import {getInfo as barlowInfo} from '@remotion/google-fonts/BarlowCondensed';
import {getInfo as jakartaInfo} from '@remotion/google-fonts/PlusJakartaSans';
import {staticFile} from 'remotion';

// Google Fonts, names from @remotion/google-fonts. The two files are kept in public/fonts,
// so a render never waits for the internet and always looks the same.
export const DISPLAY = barlowInfo().fontFamily;
export const LABEL = jakartaInfo().fontFamily;

let loading: Promise<unknown> | null = null;
export const fontsReady = () => {
	loading =
		loading ??
		Promise.all(
			[
				new FontFace(
					DISPLAY,
					`url(${staticFile('fonts/BarlowCondensed-BlackItalic.woff2')})`,
					{style: 'italic', weight: '900'},
				),
				new FontFace(
					LABEL,
					`url(${staticFile('fonts/PlusJakartaSans.woff2')})`,
					{weight: '200 800'},
				),
			].map(async (font) => document.fonts.add(await font.load())),
		);
	return loading;
};

let context: CanvasRenderingContext2D | null = null;
// Width of a title in px at font size 1000. Only call it once the fonts are ready.
export const widthAt1000 = (text: string) => {
	context = context ?? document.createElement('canvas').getContext('2d');
	if (!context) return text.length * 430;
	context.font = `italic 900 1000px "${DISPLAY}"`;
	return context.measureText(text).width;
};
export const fitTitle = (text: string, max: number, size: number) =>
	Math.min(size, Math.floor((max / widthAt1000(text)) * 1000));
