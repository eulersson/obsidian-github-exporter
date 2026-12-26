import { DEFAULT_MASK_SETTINGS, MaskSettings } from './mask';

/**
 * One more website fed from the same vault: its own repository and its own
 * property. The token, the username and the masking are shared by all of them.
 */
export interface ExtraSite {
	/** Shown when choosing where to publish. */
	name: string;
	githubRepo: string;
	/** A note belongs to the site when this property has a value. Several, separated by commas: any of them. */
	property: string;
	targetBranch: string;
	targetDir: string;
}

export interface GitHubExporterSettings {
	githubToken: string;
	githubUsername: string;
	githubRepo: string;
	hostedUrl: string;
	targetBranch: string;
	targetDir: string;
	mask: MaskSettings;
	sites: ExtraSite[];
}

export const DEFAULT_SITE: ExtraSite = {
	name: '',
	githubRepo: '',
	property: '',
	targetBranch: 'main',
	targetDir: 'content',
};

export const DEFAULT_SETTINGS: GitHubExporterSettings = {
	githubToken: '',
	githubUsername: '',
	githubRepo: '',
	hostedUrl: '',
	targetBranch: 'main',
	targetDir: 'content',
	mask: DEFAULT_MASK_SETTINGS,
	sites: [],
};

/**
 * Merge stored data over the defaults. `mask` needs its own merge — a shallow
 * `Object.assign` would either drop new mask fields from an older `data.json`
 * or hand out the shared default object for callers to mutate in place.
 */
export function mergeSettings(stored: Partial<GitHubExporterSettings> | null): GitHubExporterSettings {
	const mask: Partial<MaskSettings> = stored?.mask ?? {};
	return {
		...DEFAULT_SETTINGS,
		...(stored ?? {}),
		mask: {
			...DEFAULT_MASK_SETTINGS,
			...mask,
			privateCallouts: [...(mask.privateCallouts ?? DEFAULT_MASK_SETTINGS.privateCallouts)],
			rules: [...(mask.rules ?? [])],
			denyPatterns: [...(mask.denyPatterns ?? [])],
		},
		sites: (stored?.sites ?? []).map(site => ({ ...DEFAULT_SITE, ...site })),
	};
}

/** The settings to publish an extra site with: the shared ones, aimed at its repository. */
export function settingsFor(settings: GitHubExporterSettings, site: ExtraSite): GitHubExporterSettings {
	const { githubRepo, targetBranch, targetDir } = site;
	return { ...settings, githubRepo, targetBranch, targetDir };
}

/** The names in a site's `property`: `cycle, khenpo` → both. */
export function propertiesOf(site: ExtraSite): string[] {
	return site.property.split(',').map(name => name.trim()).filter(name => name !== '');
}

/** Somewhere to publish to, with the settings already aimed at it. */
export interface Destination {
	name: string;
	settings: GitHubExporterSettings;
	/** Missing for the first site. */
	site?: ExtraSite;
}

/** Every site that is set up: the first one, then the extra ones. */
export function destinations(settings: GitHubExporterSettings): Destination[] {
	const address = settings.hostedUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
	return [
		{ name: address || settings.githubRepo, settings },
		...settings.sites.map(site => ({
			name: site.name || site.githubRepo || 'Site without a name',
			settings: settingsFor(settings, site),
			site,
		})),
	];
}
