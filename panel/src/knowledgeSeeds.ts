import type { ImportBatch } from "./imports";
import type { MapNote } from "./KnowledgeMap";
export { amazonRepoCategories } from "./amazonKnowledgeRepo";
export { amazonKnowledgeCategories } from "./amazonKnowledgeBase";
export const amazonKnowledge: ImportBatch<MapNote>[] = [];
