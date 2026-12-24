import {z} from 'zod';

export const leaderboardSchema = z.object({
	campaign: z.object({
		brandName: z.string(),
		programTitle: z.string().min(1),
		period: z.string().min(1),
		hashtag: z.string(),
		disclaimer: z.string(),
		audioTrack: z.string(),
		// Optional. BM and weight when left out.
		language: z.enum(['ms', 'en']).optional(),
		measure: z.enum(['weight', 'size']).optional(),
	}),
	participants: z
		.array(
			z.object({
				name: z.string(),
				percentLost: z.number(),
				kgLost: z.number().nullable(),
				group: z.string().optional(),
			}),
		)
		.min(1),
});

export type LeaderboardProps = z.infer<typeof leaderboardSchema>;
