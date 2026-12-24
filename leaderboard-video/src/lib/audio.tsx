import {useAudioData, visualizeAudio} from '@remotion/media-utils';
import React, {createContext, useContext, useMemo} from 'react';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {EVENT} from '../data/rankingData';
import {clamp01} from './motion';

const Bass = createContext(0);

// 0 (quiet) to 1 (a full bass hit), read from the music at this exact frame
export const useBass = () => useContext(Bass);

const SAMPLES = 512; // one bar of the spectrum is about 47 Hz wide
// Measured on arena-30s.mp3: between the beats it sits near .07, a hit reaches .16 to .22
const FLOOR = 0.075;
const FULL = 0.18;

export const BassProvider: React.FC<{readonly children: React.ReactNode}> = ({
	children,
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const audioData = useAudioData(staticFile(EVENT.audio));
	const bass = useMemo(() => {
		if (!audioData) return 0;
		const low = visualizeAudio({
			fps,
			frame,
			audioData,
			numberOfSamples: SAMPLES,
			optimizeFor: 'speed',
		}).slice(0, 4);
		return clamp01((Math.max(...low) - FLOOR) / (FULL - FLOOR));
	}, [audioData, fps, frame]);
	return <Bass.Provider value={bass}>{children}</Bass.Provider>;
};
