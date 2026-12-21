import type { Locator, Page } from '../../fixtures';
import type { Kind } from '../fit';

/** One screen of a scene: the audit measures and writes it, the fit spec checks it. */
export type Step = (page: Page, screen: string, kind: Kind, why: string, opts?: { primary?: Locator; scope?: string; first?: Locator[] }) => Promise<unknown>;
