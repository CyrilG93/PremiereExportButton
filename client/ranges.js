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

// Number each output and preserve files from previous batches.
function planFiles(ranges, prefix, extension, exists) {
    return ranges.map((range, index) => {
        const base = fileStem(prefix || range.name) + '_' + String(index + 1).padStart(3, '0');
        let name = base + extension;
        for (let v = 2; exists(name); v++) name = base + '_V' + v + extension;
        return { ...range, name };
    });
}
