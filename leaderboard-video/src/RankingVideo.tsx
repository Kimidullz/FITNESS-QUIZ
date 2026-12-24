import React, {useEffect, useState} from 'react';
import {
	AbsoluteFill,
	Audio,
	cancelRender,
	continueRender,
	delayRender,
	Freeze,
	Sequence,
	staticFile,
	useCurrentFrame,
} from 'remotion';
import {Arena} from './components/Arena';
import {Bug, Ticker} from './components/Broadcast';
import {Camera, Grain, Transitions, Whip} from './components/Screen';
import {BRAND, EVENT, type Lang} from './data/rankingData';
import {BassProvider} from './lib/audio';
import {fontsReady} from './lib/fonts';
import {Scene1Intro} from './scenes/Scene1Intro';
import {Scene2Top10} from './scenes/Scene2Top10';
import {Scene3Top3Reveal} from './scenes/Scene3Top3Reveal';
import {Scene4FinalPodium} from './scenes/Scene4FinalPodium';
import {SCENES} from './timeline';

const {intro, top10, top3, podium} = SCENES;

const Picture: React.FC<{readonly lang: Lang}> = ({lang}) => (
	<BassProvider>
		<Camera>
			<Arena />
			<Sequence
				name="1 Intro"
				from={intro.from}
				durationInFrames={intro.frames}
			>
				<Whip first frames={intro.frames}>
					<Scene1Intro lang={lang} />
				</Whip>
			</Sequence>
			<Sequence
				name="2 Top 10"
				from={top10.from}
				durationInFrames={top10.frames}
			>
				<Whip frames={top10.frames}>
					<Scene2Top10 />
				</Whip>
			</Sequence>
			<Sequence
				name="3 Top 3 reveal"
				from={top3.from}
				durationInFrames={top3.frames}
			>
				<Scene3Top3Reveal lang={lang} />
			</Sequence>
			<Sequence
				name="4 Podium"
				from={podium.from}
				durationInFrames={podium.frames}
			>
				<Whip last frames={podium.frames}>
					<Scene4FinalPodium lang={lang} />
				</Whip>
			</Sequence>
		</Camera>
		<Bug lang={lang} from={top10.from} to={podium.from} />
		<Ticker lang={lang} />
		<Transitions />
		<Grain />
	</BassProvider>
);

export const RankingVideo: React.FC<{readonly lang: Lang}> = ({lang}) => {
	const frame = useCurrentFrame();
	const [ready, setReady] = useState(false);
	const [handle] = useState(() =>
		delayRender('Loading Barlow Condensed and Plus Jakarta Sans'),
	);
	useEffect(() => {
		fontsReady()
			.then(() => {
				setReady(true);
				continueRender(handle);
			})
			.catch((err) => cancelRender(err));
	}, [handle]);
	return (
		<AbsoluteFill style={{backgroundColor: BRAND.obsidian}}>
			<Audio src={staticFile(EVENT.audio)} />
			{ready ? (
				// The very first picture is the finished opener, because WhatsApp shows it before the video plays
				<Freeze frame={216} active={frame === 0}>
					<Picture lang={lang} />
				</Freeze>
			) : null}
		</AbsoluteFill>
	);
};
