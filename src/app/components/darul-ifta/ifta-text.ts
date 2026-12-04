import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { iftaParagraphs } from '../../models/darul-ifta';

/**
 * A question or answer as plain paragraphs. Each paragraph is `dir="auto"`, so Urdu
 * reads right-to-left and English left-to-right, whatever the page language is.
 * Text only (no HTML is ever rendered from the API).
 */
@Component({
  selector: 'app-ifta-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @for (para of paragraphs(); track $index) {
      <p dir="auto" class="ifta-para mt-3 whitespace-pre-line text-start text-base leading-relaxed text-ink first:mt-0">{{ para }}</p>
    }
  `,
  styles: `
    /* Urdu paragraphs (dir=auto resolves to rtl) get the Nastaliq face and room for its tall letters. */
    .ifta-para:dir(rtl) {
      font-family: var(--font-urdu);
      line-height: 2.3;
    }
  `,
})
export class IftaText {
  readonly text = input<string | null | undefined>('');
  protected readonly paragraphs = computed(() => iftaParagraphs(this.text()));
}
