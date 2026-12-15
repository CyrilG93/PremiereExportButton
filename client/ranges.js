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

// Migrate the original sequence, first clip and custom prefix choices.
function savedPattern(saved) {
    if (saved.pattern) return saved.pattern;
    if (saved.naming === 'clip') return '{CLIP}_{VVV}';
    if (saved.naming === 'custom' && saved.custom) return saved.custom + '_{VVV}';
    return '{SEQ}_{VVV}';
}

// Reserve names within the batch too, including repeated clip names without numbers.
function planFiles(ranges, pattern, sequence, extension, exists) {
    const reserved = new Set();
    const now = new Date();
    return ranges.map((range, index) => {
        const base = fileStem(parseSuffixPattern(pattern, index + 1, sequence, range.name, now));
        let name = base + extension;
        for (let v = 2; reserved.has(name.toLowerCase()) || exists(name); v++) name = base + '_V' + v + extension;
        reserved.add(name.toLowerCase());
        return { ...range, name };
    });
}
