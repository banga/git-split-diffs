import { T } from './formattedString';
import { SpannedString } from './SpannedString';
import { wrapSpannedStringByWord } from './wrapSpannedStringByWord';

const LONE_SURROGATE_REGEX =
    /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

function wrapString(string: string, width: number): string[] {
    return Array.from(
        wrapSpannedStringByWord(T().appendString(string), width)
    ).map((formattedString) => formattedString.getString());
}

test('single line', () => {
    expect(wrapString('one two three', 100)).toEqual(['one two three']);
});

test('one word per line', () => {
    expect(wrapString('one two three', 5)).toEqual(['one ', 'two ', 'three']);
});

test('multiple words per line', () => {
    expect(wrapString('one two three four five six', 10)).toEqual([
        'one two ',
        'three four',
        ' five six',
    ]);
});

test('leading and trailing spaces', () => {
    expect(wrapString(' one two ', 3)).toEqual([' ', 'one', ' ', 'two', ' ']);
});

test('multiple spaces', () => {
    expect(wrapString('one   two', 4)).toEqual(['one ', '  ', 'two']);
});

test('break long words', () => {
    expect(wrapString('one longword two', 3)).toEqual([
        'one',
        ' lo',
        'ngw',
        'ord',
        ' ',
        'two',
    ]);
});

test('should not add or remove characters', () => {
    for (const s of ['\none\n\ntwo three four\n']) {
        expect(wrapString(s, 3).join('')).toEqual(s);
    }
});

test('snapshot tests', () => {
    function wrapAndJoin(text: string, width: number): string {
        return wrapString(text, width).join('\n');
    }

    expect(
        wrapAndJoin(
            `export function defaultTheme(chalkInstance: Chalk): Theme {
    return {
        COMMIT_SHA_COLOR: chalkInstance.green,
        COMMIT_AUTHOR_COLOR: chalkInstance.blueBright,
        COMMIT_DATE_COLOR: chalkInstance.white,
        FILE_NAME_COLOR: chalkInstance.yellowBright,
        FILE_NAME_BORDER_COLOR: chalkInstance.yellow,
        HUNK_HEADER_COLOR: chalkInstance.white.dim,
        DELETED_LINE_COLOR: chalkInstance.redBright,
        INSERTED_LINE_COLOR: chalkInstance.greenBright,
        UNMODIFIED_LINE_COLOR: chalkInstance.white,
        MISSING_LINE_COLOR: chalkInstance.white,
    };
}`,
            80
        )
    ).toMatchInlineSnapshot(`
        "export function defaultTheme(chalkInstance: Chalk): Theme {
            return {
                
        COMMIT_SHA_COLOR: chalkInstance.green,
                COMMIT_AUTHOR_COLOR: 
        chalkInstance.blueBright,
                COMMIT_DATE_COLOR: chalkInstance.white,
                
        FILE_NAME_COLOR: chalkInstance.yellowBright,
                FILE_NAME_BORDER_COLOR: 
        chalkInstance.yellow,
                HUNK_HEADER_COLOR: chalkInstance.white.dim,
                
        DELETED_LINE_COLOR: chalkInstance.redBright,
                INSERTED_LINE_COLOR: 
        chalkInstance.greenBright,
                UNMODIFIED_LINE_COLOR: chalkInstance.white,
           
             MISSING_LINE_COLOR: chalkInstance.white,
            };
        }"
    `);

    expect(
        wrapAndJoin(
            `“TO THE RED-HEADED LEAGUE: On account of the bequest of the late Ezekiah Hopkins, of Lebanon, Pennsylvania, U.S.A., there is now another vacancy open which entitles a member of the League to a salary of £ 4 a week for purely nominal services. All red-headed men who are sound in body and mind and above the age of twenty-one years, are eligible. Apply in person on Monday, at eleven o’clock, to Duncan Ross, at the offices of the League, 7 Pope’s Court, Fleet Street.”`,
            40
        )
    ).toMatchInlineSnapshot(`
        "“TO THE RED-HEADED LEAGUE: On account of
         the bequest of the late Ezekiah 
        Hopkins, of Lebanon, Pennsylvania, 
        U.S.A., there is now another vacancy 
        open which entitles a member of the 
        League to a salary of £ 4 a week for 
        purely nominal services. All red-headed 
        men who are sound in body and mind and 
        above the age of twenty-one years, are 
        eligible. Apply in person on Monday, at 
        eleven o’clock, to Duncan Ross, at the 
        offices of the League, 7 Pope’s Court, 
        Fleet Street.”"
    `);
});

test('wide characters', () => {
    expect(wrapString('のオリジナルのソース', 5).join('\n'))
        .toMatchInlineSnapshot(`
        "のオ
        リジ
        ナル
        のソ
        ース"
    `);
});

test('off-by-one', () => {
    expect(
        wrapString(
            '              "url": "https://homebrew.bintray.com/bottles/go-1.14.2_1.catalina.bottle.tar.gz",',
            72
        )
    ).toEqual([
        '              "url": "https://homebrew.bintray.com/bottles/go-1.14.2_1.c',
        'atalina.bottle.tar.gz",',
    ]);
});

test('emoji surrogate pairs are not split and use full width', () => {
    const input = '😀'.repeat(30) + 'END';
    const lines = wrapString(input, 51);
    expect(lines).toEqual(['😀'.repeat(25), '😀'.repeat(5) + 'END']);
    expect(lines.join('')).toEqual(input);
    for (const line of lines) {
        expect(line).not.toEqual('');
        expect(line).not.toContain('\uFFFD');
        expect(line).not.toMatch(LONE_SURROGATE_REGEX);
    }
});

test('double-width CJK characters do not add a trailing empty row', () => {
    const input = '中'.repeat(30) + 'END';
    const lines = wrapString(input, 51);
    expect(lines).toEqual(['中'.repeat(25), '中'.repeat(5) + 'END']);
    expect(lines.join('')).toEqual(input);
    for (const line of lines) {
        expect(line).not.toEqual('');
    }
});

test('mixed spaces and emoji preserve word boundaries and UTF-16 offsets', () => {
    const input = 'a 😀😀 b 😀😀 c';
    const wrapped = Array.from(
        wrapSpannedStringByWord(T().appendString(input), 8)
    );
    expect(wrapped.map((line) => line.getString()).join('')).toEqual(input);
    for (const line of wrapped) {
        expect(line.getString()).not.toMatch(LONE_SURROGATE_REGEX);
        expect(line.getWidth()).toBeLessThanOrEqual(8);
    }
});

test('preserves spans across wrapped astral characters', () => {
    const input = '😀'.repeat(6);
    const spanned = SpannedString.create<string>().appendString(input, 'bold');
    const lines = Array.from(wrapSpannedStringByWord(spanned, 6));
    expect(lines.map((line) => line.getString())).toEqual(['😀😀😀', '😀😀😀']);
    for (const line of lines) {
        expect(line.getString()).not.toMatch(LONE_SURROGATE_REGEX);
        expect(Array.from(line.iterSubstrings())).toEqual([
            ['😀😀😀', ['bold']],
        ]);
    }
});
