// Timeline positions are integer frames. End is the first frame outside the clip.
function timelineRanges(clips, minimumGap) {
    const ranges = [];
    for (const clip of clips) {
        const last = ranges[ranges.length - 1];
        if (minimumGap && last && clip.start - last.end < minimumGap) {
            last.end = Math.max(last.end, clip.end);
        } else {
            ranges.push({ ...clip });
        }
    }
    return ranges;
}

// Keep names portable and prevent project or clip names from becoming paths.
function fileStem(name) {
    const stem = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().replace(/[. ]+$/, '') || 'Export';
    return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(stem) ? '_' + stem : stem;
}

// Older Advanced patterns used V for the position in the timeline.
function savedPattern(saved) {
    if (saved.pattern) return saved.separateVersions ? saved.pattern :
        saved.pattern.replace(/\{V+\}/gi, token => token.replace(/v/gi, 'N'));
    if (saved.naming === 'clip') return '{CLIP}_{NNN}';
    if (saved.naming === 'custom' && saved.custom) return saved.custom + '_{NNN}';
    return '{SEQ}_{NNN}';
}

// Keep the timeline number fixed while finding a free version for this file.
function planFiles(ranges, pattern, sequence, extension, exists) {
    const reserved = new Set();
    const now = new Date();
    const versioned = /\{V+\}/i.test(pattern);
    return ranges.map((range, index) => {
        const stem = version => fileStem(parseSuffixPattern(pattern, version, sequence, range.name, now, index + 1));
        const base = stem(1);
        let name = base + extension;
        for (let v = 2; reserved.has(name.toLowerCase()) || exists(name); v++) {
            name = (versioned ? stem(v) : base + '_V' + v) + extension;
        }
        reserved.add(name.toLowerCase());
        return { ...range, name };
    });
}
