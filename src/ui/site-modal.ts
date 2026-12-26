import { App, SuggestModal } from 'obsidian';
import { Destination } from '../settings';

/** Asks which site an action is for. */
export class SiteModal extends SuggestModal<Destination> {
	constructor(
		app: App,
		private readonly sites: Destination[],
		question: string,
		private readonly onChoose: (site: Destination) => void,
	) {
		super(app);
		this.setPlaceholder(question);
	}

	getSuggestions(query: string): Destination[] {
		return this.sites.filter(site => site.name.toLowerCase().includes(query.trim().toLowerCase()));
	}

	renderSuggestion({ name, settings }: Destination, el: HTMLElement): void {
		el.createDiv({ text: name });
		el.createEl('small', { cls: 'ghx-subtle', text: `${settings.githubUsername}/${settings.githubRepo}` });
	}

	onChooseSuggestion(site: Destination): void {
		this.onChoose(site);
	}
}
