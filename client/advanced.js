// The modal runs in its own CEP document. Persist overrides separately from normal export.
const field = id => document.getElementById(id);
const controls = document.querySelector('fieldset');
const settingsKey = 'exportButton.timeline';
let timeline, direct, presetOverride, folderOverride;
const preference = key => Persistence.get(STORAGE_KEYS[key]);

function hostCall(method, ...args) {
    // Escape JS line separators for the older ExtendScript parser.
    const params = JSON.stringify(args).slice(1, -1).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    return new Promise((resolve, reject) => {
        csInterface.evalScript('ExportButton_' + method + '(' + params + ')', raw => {
            try {
                const response = JSON.parse(raw);
                if (response.error) reject(Object.assign(new Error(response.error), {done: response.done}));
                else resolve(response);
            } catch (e) {
                reject(new Error('Premiere did not return a valid response. Reopen Advanced Export.'));
            }
        });
    });
}

function message(text, error = false) {
    field('status').textContent = text;
    field('status').classList.toggle('error', error);
}

function setPath(id, value) {
    field(id).value = value;
    field(id).title = value;
    field(id).scrollLeft = field(id).scrollWidth;
}

// Render both the clip cuts and the resulting file boundaries on the same scale.
function preview() {
    const clips = timeline.tracks[field('track').selectedIndex] || [];
    field('gap').disabled = field('individual').checked;
    const ranges = timelineRanges(clips, field('gap').disabled ? 0 : Number(field('gap').value));
    updateSample();
    const graph = field('preview');
    graph.textContent = '';
    if (clips.length) {
        const first = clips[0].start;
        const span = clips[clips.length - 1].end - first;
        function bar(range, tag) {
            const node = document.createElement(tag);
            node.style.left = 100 * (range.start - first) / span + '%';
            node.style.width = 100 * (range.end - range.start) / span + '%';
            node.title = range.name + ' · ' + (range.end - range.start) + ' frames';
            graph.appendChild(node);
            return node;
        }
        clips.forEach(clip => bar(clip, 'span'));
        ranges.forEach((range, i) => {
            const node = bar(range, 'b');
            if ((range.end - range.start) / span > 0.06) node.textContent = i + 1;
        });
    }
    const files = ranges.length + (ranges.length === 1 ? ' file' : ' files');
    field('count').textContent = clips.length + (clips.length === 1 ? ' clip' : ' clips') + '  →  ' + files;
    field('run').textContent = 'Export ' + files;
    field('run').disabled = !ranges.length || !field('gap').checkValidity();
    message(!clips.length ? 'Select a video track containing clips.' :
        !field('destination').value ? 'Choose a destination for this project.' :
        !field('preset').value ? 'Choose a video preset (.epr).' : '');
    return ranges;
}

function outputDirectory() {
    const dir = field('destination').value;
    return dir && field('folder').checked ? path.join(dir, fileStem(timeline.name)) : dir;
}

async function exportExtension(preset) {
    const info = await hostCall('rangeExtension', preset);
    return /^\.?[a-z][a-z0-9]{1,8}$/i.test(info.extension || '') && !/undefined|null|false/i.test(info.extension)
        ? '.' + info.extension.replace(/^\./, '') : getExtensionFromPreset(preset, true);
}

// Cache a directory snapshot for typing. Export always checks the current files again.
let sampleKey, sampleFiles = new Set(), sampleExtension = '';
async function loadSampleFiles(key, dir, preset) {
    try {
        const [ext, files] = await Promise.all([exportExtension(preset), fs.promises.readdir(dir)]);
        if (key !== sampleKey) return;
        sampleFiles = new Set(files.map(name => name.toLowerCase()));
        sampleExtension = ext;
        updateSample();
    } catch (error) {
        // A new destination may not exist until the first export.
    }
}

function updateSample() {
    const clip = timeline.tracks[field('track').selectedIndex]?.[0];
    const pattern = field('pattern').value.trim();
    const dir = outputDirectory(), preset = field('preset').value;
    const key = JSON.stringify([dir, preset]);
    if (key !== sampleKey) {
        sampleKey = key;
        sampleFiles.clear();
        sampleExtension = '';
        if (preset && path.isAbsolute(dir)) loadSampleFiles(key, dir, preset);
    }
    const name = clip && pattern ? planFiles([clip], pattern, timeline.name, '',
        stem => sampleFiles.has((stem + sampleExtension).toLowerCase()))[0].name : '';
    field('sample').textContent = name ? 'Preview: ' + name : '';
    field('sample').title = name;
}

// CEP can load the document before Premiere brings its native window forward.
function notifyPanel(type) {
    try {
        csInterface.dispatchEvent(new CSEvent(type, 'APPLICATION', 'PPRO', ADVANCED_ID));
    } catch (error) {
        console.warn(error);
    }
}

function confirmDisplay() {
    requestAnimationFrame(() => {
        if (document.hasFocus() && String(csInterface.isWindowVisible()) === 'true') {
            notifyPanel(ADVANCED_VISIBLE);
        }
    });
}
window.addEventListener('focus', confirmDisplay);
window.addEventListener('pagehide', () => notifyPanel(ADVANCED_CLOSED));
confirmDisplay();

// Cancel the retry immediately when the user dismisses a newly opened dialog.
function closeAdvanced() {
    notifyPanel(ADVANCED_CLOSED);
    csInterface.closeExtension();
}

async function startDialog() {
    applyPremierePanelTheme();
    Persistence.init();
    timeline = await hostCall('timeline');
    const saved = JSON.parse(localStorage.getItem(settingsKey) || '{}');
    direct = preference('PREMIERE_DIRECT') === 'true';
    field('engine').textContent = direct ? 'Premiere Direct' : 'Media Encoder';
    field('sequence').textContent = timeline.name;
    timeline.tracks.forEach((clips, i) => field('track').add(new Option('V' + (i + 1), i)));
    field('track').selectedIndex = timeline.tracks[saved.track] ? saved.track :
        Math.max(0, timeline.tracks.findIndex(clips => clips.length));
    if (saved.individual) field('individual').checked = true;
    field('gap').value = saved.gap || 1;
    field('pattern').value = savedPattern(saved);
    field('autoClose').checked = !!saved.autoClose;
    field('folder').checked = !!saved.folder;
    field('remember').checked = saved.remember !== false;
    presetOverride = saved.preset;
    folderOverride = saved.destination;
    setDefaultPresets(os.platform() === 'win32');
    const fallback = panelCanAccessPreset(defaultPresets.video) ? defaultPresets.video : '';
    setPath('preset', presetOverride || preference('VIDEO_PRESET') || fallback);
    let destination = '';
    if (preference('DOWNLOAD_ENABLED') === 'true') {
        destination = preference('FIXED_FOLDER') || path.join(os.homedir(), 'Downloads');
    } else if (timeline.project) {
        destination = path.dirname(timeline.project);
        const depth = Number(preference('FOLDER_DEPTH'));
        for (let i = 0; i < depth && path.dirname(destination) !== destination; i++) destination = path.dirname(destination);
        destination = path.join(destination, preference('EXPORT_FOLDER') || 'EXPORTS');
    }
    setPath('destination', folderOverride || destination);
    controls.disabled = false;
    preview();
}

function browse(folder) {
    const result = window.cep.fs.showOpenDialogEx(false, folder, folder ? 'Select folder' : 'Select video preset',
        '', folder ? [] : ['epr']);
    if (!result.err && result.data && result.data[0]) {
        let value = result.data[0];
        if (/^file:/i.test(value)) value = require('url').fileURLToPath(value);
        if (folder) setPath('destination', folderOverride = value);
        else setPath('preset', presetOverride = value);
        preview();
    }
}

async function submitBatch(event) {
    event.preventDefault();
    if (controls.disabled) return;
    const ranges = preview();
    if (field('run').disabled) return;
    controls.disabled = field('run').disabled = field('cancel').disabled = true;
    try {
        const preset = field('preset').value;
        const pattern = field('pattern').value.trim();
        const autoClose = field('autoClose').checked;
        const dir = outputDirectory();
        if (!preset || !dir || !path.isAbsolute(dir)) throw Error('Choose a video preset and destination.');
        if (!pattern) throw Error('Enter a naming pattern.');
        const latest = await hostCall('timeline');
        if (JSON.stringify(latest) !== JSON.stringify(timeline)) throw Error('Timeline changed. Reopen Advanced Export.');
        const ext = await exportExtension(preset);
        fs.mkdirSync(dir, {recursive: true});
        const jobs = planFiles(ranges, pattern, timeline.name, ext, name => fs.existsSync(path.join(dir, name)))
            .map(({start, end, name}) => ({start, end, output: path.join(dir, name)}));
        const settings = field('remember').checked ? {
            track: field('track').selectedIndex, gap: field('gap').value, individual: field('individual').checked,
            pattern, separateVersions: true, autoClose, folder: field('folder').checked, preset: presetOverride, destination: folderOverride
        } : {remember: false};
        localStorage.setItem(settingsKey, JSON.stringify(settings));
        message(direct ? 'Rendering in Premiere…' : 'Sending to Media Encoder…');
        const result = await hostCall('renderRanges', timeline.id, jobs, preset, direct, panelCanAccessPreset(preset));
        // Never dismiss a failure or a partial submission.
        if (result.done !== jobs.length) throw Object.assign(Error('Incomplete batch.'), {done: result.done});
        if (autoClose) return closeAdvanced();
        message(result.done + (direct ? ' exported to ' : ' queued in Media Encoder for ') + dir);
        field('cancel').textContent = 'Done';
        field('run').hidden = true;
    } catch (e) {
        // A retry after partial acceptance would duplicate jobs in Media Encoder.
        if (e.done) {
            field('run').hidden = true;
            field('cancel').textContent = 'Close';
            message(e.done + (direct ? ' exported. ' : ' queued. Check Media Encoder before retrying. ') + e.message, true);
        } else {
            controls.disabled = field('run').disabled = false;
            message(e.message, true);
        }
    } finally {
        field('cancel').disabled = false;
    }
}

field('advanced').onsubmit = submitBatch;
controls.oninput = event => event.target === field('pattern') ? updateSample() : preview();
// Insert tokens at the caret or replace the selected part of the pattern.
field('tokens').onclick = event => {
    if (event.target.tagName !== 'BUTTON') return;
    const input = field('pattern');
    input.setRangeText(event.target.textContent, input.selectionStart, input.selectionEnd, 'end');
    input.focus();
    updateSample();
};
field('pickFolder').onclick = () => browse(true);
field('pickPreset').onclick = () => browse(false);
field('cancel').onclick = () => closeAdvanced();
window.onkeydown = event => {
    if (event.key === 'Escape') field('cancel').click();
};
startDialog().catch(e => message(e.message, true));
