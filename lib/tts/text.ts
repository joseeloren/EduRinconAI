/** Deterministic on both sides: audio never speaks code, links or evidence markers. */
export function speechText(text: string) {
    return text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/https?:\/\/\S+/g, ' ').replace(/\[(?:F|S|C)\d+[^\]]*\]/gi, ' ')
        .replace(/<[^>]*>/g, ' ').replace(/[*#_~>|]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function speechChunks(text: string): string[] {
    const clean = speechText(text);
    if (clean.length > 24000) throw Error('VOICE_TEXT_LIMIT');
    const parts: string[] = [];
    let rest = clean;
    while (rest.length) {
        let end = Math.min(360, rest.length);
        if (rest.length > end) {
            const sentence = rest.slice(0, end).match(/^([\s\S]*[.!?;:]\s)/)?.[1].length;
            end = sentence && sentence > 80 ? sentence : rest.lastIndexOf(' ', end);
            if (end < 1) end = 360;
        }
        parts.push(rest.slice(0, end).trim()); rest = rest.slice(end).trim();
    }
    return parts;
}
