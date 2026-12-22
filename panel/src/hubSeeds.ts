import type { ImportBatch } from "./imports";
import type { Priority } from "./Priority";
type SeedTodo = {
    id: string;
    title: string;
    createdAt: string;
    completedAt?: string;
    due?: string;
    priority?: Priority;
};
export const todoSeeds: Record<string, ImportBatch<SeedTodo>[]> = {};
export type MeetingSeed = {
    id: string;
    date: string;
    topic: string;
    with: string;
    html: string;
    actions?: string;
    match?: RegExp;
};
export const meetingSeeds: Record<string, MeetingSeed[]> = {};
