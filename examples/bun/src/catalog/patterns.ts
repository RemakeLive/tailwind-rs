import {
  AuraPage,
  ButtonGroupPage,
  ChartsPage,
  ClipboardPage,
  ComboboxPage,
  DatepickerPage,
  FormsPage,
  GalleryPage,
  Hover3DPage,
  HoverGalleryPage,
  NumberInputPage,
  QrCodePage,
  TextRotatePage,
  TimepickerPage,
  TypographyPage,
  VideoPage
} from "../docs/DemoPages.tsx";
import type { CatalogItem } from "./types.ts";

export const patternCatalog: readonly CatalogItem[] = [
  {
    slug: "button-group",
    name: "Button Group",
    category: "actions",
    description: "Group related actions into one compact segmented control.",
    demo: ButtonGroupPage,
    keywords: ["segmented control"],
    code: `<ButtonGroupDemo />`,
    css: `.button-group { @apply inline-flex overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm; }`
  },
  {
    slug: "clipboard",
    name: "Clipboard",
    category: "actions",
    description: "Copy a useful command or value with a visible success or manual-copy state.",
    demo: ClipboardPage,
    keywords: ["copy paste"],
    code: `<CopyField value="bun run verify" />`,
    css: `.copy-field-row { display: flex; flex-direction: column; gap: 0.5rem; }`
  },
  {
    slug: "gallery",
    name: "Gallery",
    category: "data-display",
    description: "Select visual tiles and inspect a larger captioned preview.",
    demo: GalleryPage,
    keywords: ["image grid media"],
    code: `<GalleryDemo />`,
    css: `.gallery-picker { display: grid; gap: 0.75rem; grid-template-columns: 1fr; }`
  },
  {
    slug: "hover-gallery",
    name: "Hover Gallery",
    category: "data-display",
    description: "Preview the same local visuals on pointer hover while preserving focus, click, and touch selection.",
    demo: HoverGalleryPage,
    keywords: ["hover gallery image preview"],
    code: `<HoverGalleryDemo />`,
    css: `.gallery-thumb[aria-pressed="true"] { border-color: #4f46e5; }`
  },
  {
    slug: "hover-3d",
    name: "Hover 3D",
    category: "data-display",
    description: "Enhance a card with restrained pointer tilt while keeping content fully available without motion.",
    demo: Hover3DPage,
    keywords: ["tilt perspective card"],
    code: `<Hover3DDemo />`,
    css: `.tilt-card { transform: rotateX(var(--tilt-x,0deg)) rotateY(var(--tilt-y,0deg)); }`
  },
  {
    slug: "text-rotate",
    name: "Text Rotate",
    category: "data-display",
    description: "Rotate decorative words with a stable screen-reader sentence and real pause control.",
    demo: TextRotatePage,
    keywords: ["animated words typography"],
    code: `<TextRotateDemo />`,
    css: `.wordspin-track { animation: text-rotate 6s steps(1, end) infinite; }`
  },
  {
    slug: "typography",
    name: "Typography",
    category: "data-display",
    description: "Readable headings, body copy, quotes, lists, and inline code using semantic markup.",
    demo: TypographyPage,
    keywords: ["prose article type"],
    code: `<article className="typography-demo">
  <h2 className="typography-display">Designing deterministic interfaces</h2>
  <p>Body copy uses comfortable line height and measure.</p>
</article>`,
    css: `.typography-demo { max-width: 42rem; line-height: 1.7; }`
  },
  {
    slug: "charts",
    name: "Charts",
    category: "data-display",
    description: "Show dependency-free labeled bars backed by the same values in a visible table.",
    demo: ChartsPage,
    keywords: ["bar chart graph data visualization"],
    code: `<ChartsDemo />`,
    css: `.bar-chart { align-items: end; display: grid; grid-auto-flow: column; height: 13rem; position: relative; }`
  },
  {
    slug: "qr-code",
    name: "QR Code",
    category: "data-display",
    description: "Display a locally generated static QR fixture with an equivalent clickable destination.",
    demo: QrCodePage,
    keywords: ["qr barcode link"],
    code: `<QrCodeDemo />`,
    css: `.qr-demo { align-items: center; display: grid; gap: 1.5rem; grid-template-columns: 1fr; }`
  },
  {
    slug: "video",
    name: "Video",
    category: "data-display",
    description: "Play a tiny self-authored local clip through native video controls.",
    demo: VideoPage,
    keywords: ["media player mp4"],
    code: `<video controls playsInline preload="metadata" src={videoUrl} />`,
    css: `.video-demo video { aspect-ratio: 16 / 9; width: 100%; }`
  },
  {
    slug: "aura",
    name: "Aura",
    category: "feedback",
    description: "Highlight one surface with a restrained animated glow and border frame.",
    demo: AuraPage,
    keywords: ["glow highlight border"],
    code: `<AuraDemo />`,
    css: `.aura-frame { animation: aura-pulse 3s ease-in-out 1; }`
  },
  {
    slug: "forms",
    name: "Forms",
    category: "data-input",
    description: "Compose labeled native controls, browser validation, and a local submit result.",
    demo: FormsPage,
    keywords: ["contact form validation"],
    code: `<FormsDemo />`,
    css: `.form-demo { display: grid; gap: 1rem; max-width: 32rem; }`
  },
  {
    slug: "datepicker",
    name: "Datepicker",
    category: "data-input",
    description: "Choose a start and end date with native controls and a live range summary.",
    demo: DatepickerPage,
    keywords: ["date picker range calendar"],
    code: `<DatepickerDemo />`,
    css: `.date-range-demo { max-width: 38rem; }`
  },
  {
    slug: "timepicker",
    name: "Timepicker",
    category: "data-input",
    description: "Pick a time with native min, max, and step behavior plus a live value.",
    demo: TimepickerPage,
    keywords: ["time picker clock"],
    code: `<TimepickerDemo />`,
    css: `.time-demo { max-width: 24rem; }`
  },
  {
    slug: "number-input",
    name: "Number Input",
    category: "data-input",
    description: "Edit a bounded numeric value natively with optional labeled step buttons.",
    demo: NumberInputPage,
    keywords: ["quantity spinner stepper input"],
    code: `<NumberInputDemo />`,
    css: `.number-input-row { display: grid; grid-template-columns: auto minmax(0,1fr) auto; gap: 0.5rem; }`
  },
  {
    slug: "combobox",
    name: "Combobox",
    category: "data-input",
    description: "Offer native text suggestions through input and datalist without custom ARIA behavior.",
    demo: ComboboxPage,
    keywords: ["autocomplete datalist suggestions"],
    code: `<ComboboxDemo />`,
    css: `.combobox-demo { max-width: 24rem; }`
  }
];
