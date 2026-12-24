import barlow from '@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2';
import React, {
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import {
	AbsoluteFill,
	Audio,
	cancelRender,
	continueRender,
	delayRender,
	Sequence,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import icon from '../../checkin/icon-512.png';
import logo from '../../checkin/logo.png';
import {engine, toData} from './engine';
import type {LeaderboardProps} from './schema';

const loadFonts = () =>
	Promise.all(
		[
			new FontFace('Barlow Condensed', `url(${barlow})`, {
				weight: '900',
				style: 'italic',
			}),
			new FontFace(
				'Plus Jakarta Sans',
				`url(${staticFile('fonts/PlusJakartaSans.woff2')})`,
				{weight: '200 800'},
			),
		].map(async (font) => {
			document.fonts.add(await font.load());
		}),
	);

const loadImage = async (src: string) => {
	const image = new Image();
	image.src = src;
	await image.decode();
	return image;
};

export const Leaderboard: React.FC<LeaderboardProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps, width, height} = useVideoConfig();
	const canvas = useRef<HTMLCanvasElement>(null);
	const [images, setImages] = useState<{
		logo: HTMLImageElement;
		icon: HTMLImageElement;
	} | null>(null);
	const [handle] = useState(() => delayRender('Loading fonts and logo'));
	const data = useMemo(() => toData(props), [props]);
	const plan = useMemo(() => engine.plan(data), [data]);

	useEffect(() => {
		Promise.all([loadImage(logo), loadImage(icon), loadFonts()])
			.then(([l, i]) => setImages({logo: l, icon: i}))
			.catch((err) => cancelRender(err));
	}, []);

	const painter = useMemo(() => {
		const context = images && canvas.current?.getContext('2d', {alpha: false});
		return context
			? engine.painter(context, data, {...images, stage: engine.stage3d()})
			: null;
	}, [images, data]);

	useLayoutEffect(() => {
		if (!painter) return;
		// The very first picture is the finished title, because WhatsApp shows it before the video plays.
		painter.draw(frame === 0 ? 3.6 : frame / fps);
		continueRender(handle);
	}, [painter, frame, fps, handle]);

	const track = props.campaign.audioTrack.replace(/^\/?public\//, '');
	const ownBeat = track.endsWith('hype-beat.mp3');

	return (
		<AbsoluteFill className="bg-black">
			<canvas
				ref={canvas}
				width={width}
				height={height}
				className="h-full w-full"
			/>
			{ownBeat ? (
				// hype-beat.mp3 holds one piece of music per scene, so small groups can skip a scene and every hit still lands.
				plan.map((scene) => {
					const from = Math.round(scene.a * fps);
					return (
						<Sequence
							key={scene.k}
							name={scene.k}
							from={from}
							durationInFrames={Math.round(scene.b * fps) - from}
							layout="none"
						>
							<Audio
								src={staticFile(track)}
								startFrom={Math.round(engine.CUT[scene.k][0] * engine.FR * fps)}
							/>
						</Sequence>
					);
				})
			) : (
				<Audio src={staticFile(track)} />
			)}
		</AbsoluteFill>
	);
};
