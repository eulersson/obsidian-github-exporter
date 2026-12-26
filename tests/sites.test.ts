import assert from 'node:assert/strict';
import test from 'node:test';
import type { Octokit } from '@octokit/core';
import type { App } from 'obsidian';
import { computePublishPlan } from '../src/publish/plan';
import { DEFAULT_SITE, mergeSettings, settingsFor } from '../src/settings';
import { TFile } from './stubs/obsidian';

const site = { ...DEFAULT_SITE, name: 'Second', githubRepo: 'second', property: 'cycle' };
const settings = mergeSettings({ githubToken: 't', githubUsername: 'me', githubRepo: 'first', sites: [site] });

/** A vault with these notes: path → its frontmatter. The text of each is its own path. */
function vault(notes: Record<string, Record<string, unknown>>): App {
	const files = Object.keys(notes).map(path => new TFile(path));
	return {
		vault: {
			getAbstractFileByPath: () => null,
			getConfig: () => 'Attachments',
			getMarkdownFiles: () => files,
			getFiles: () => [...files, new TFile('demo.html')],
			read: (file: TFile) => Promise.resolve(file.extension === 'html' ? '<!-- publish: true -->' : file.path),
		},
		metadataCache: { getFileCache: (file: TFile) => ({ frontmatter: notes[file.path] }) },
	} as unknown as App;
}

/** A repository with these paths, which also writes down what it was asked for. */
function github(paths: string[], asked: string[] = []): Octokit {
	return {
		request: (route: string, options: { repo: string }) => {
			asked.push(options.repo);
			if (route.includes('/git/ref/')) return Promise.resolve({ data: { object: { sha: 'c' } } });
			if (route.includes('/git/commits/')) return Promise.resolve({ data: { sha: 'c', tree: { sha: 't' } } });
			return Promise.resolve({ data: { tree: paths.map(path => ({ path, type: 'blob', sha: 'old', mode: '100644' })) } });
		},
	} as unknown as Octokit;
}

const notes = {
	'Both.md': { publish: true, cycle: '[[Cycle]]' },
	'Only second.md': { cycle: '[[Cycle]]' },
	'Only first.md': { publish: true },
	'Neither.md': { publish: false, cycle: '' },
	'Turned off.md': { cycle: false },
};

test('the first site takes the notes with publish: true, and marked HTML', async () => {
	const plan = await computePublishPlan(vault(notes), github([]), settings);
	assert.deepEqual(plan.files.map(file => file.path), ['Both.md', 'Only first.md', 'demo.html']);
});

test('an extra site takes the notes whose property has a value, and goes to its own repository', async () => {
	const asked: string[] = [];
	const plan = await computePublishPlan(vault(notes), github([], asked), settingsFor(settings, site), { site });
	assert.deepEqual(plan.files.map(file => file.remotePath), ['content/Both.md', 'content/Only second.md']);
	assert.deepEqual([...new Set(asked)], ['second']);
});

test('an extra site deletes what no note claims, and nothing outside its directory', async () => {
	const repo = github(['content/Both.md', 'content/Gone.md', 'content.config.js', 'src/page.astro']);
	const plan = await computePublishPlan(vault(notes), repo, settingsFor(settings, site), { site });
	assert.deepEqual(plan.files.filter(file => file.action === 'delete').map(file => file.remotePath), ['content/Gone.md']);
});

test('settings saved before there were sites still load', () => {
	const old = mergeSettings({ githubRepo: 'notes' });
	assert.deepEqual(old.sites, []);
	assert.equal(mergeSettings({ sites: [{ name: 'A', githubRepo: 'a', property: 'x' } as typeof site] }).sites[0]?.targetDir, 'content');
});
