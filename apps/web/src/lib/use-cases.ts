import type { Evening } from "#/components/landscape";

/** The pages about one kind of work each. Everything they say about the app has to be true of the
 *  current release: check here when a feature changes. */

type Question = { q: string; a: string };

export type UseCase = {
  path: "/writing" | "/role-play" | "/journal";
  /** How other pages link here. */
  label: string;
  teaser: string;
  title: string;
  description: string;
  heading: string;
  lede: string;
  evening: Evening;
  shot: string;
  alt: string;
  /** What Hanoki does for this kind of work. */
  partsHeading: string;
  parts: Array<{ title: string; body: string }>;
  picture: { src: string; alt: string; width: number; height: number; title: string; body: string };
  startHeading: string;
  startNote: string;
  starts: Array<{ title: string; prompt: string }>;
  faq: Array<Question>;
};

export const writing: UseCase = {
  path: "/writing",
  label: "Writing fiction",
  teaser: "Chapters, characters and drafts in one library.",
  title: "AI Novel Writing App for Mac and Linux — Hanoki",
  description:
    "Write novels and short stories with AI in a calm desktop app. Keep chapters beside character sheets, compare drafts and use any model. Free and open source.",
  heading: "Write the novel, with help nearby",
  lede: "Hanoki is a free AI writing app for novels and short stories. Your chapters, characters and conversations live in one library, on your own computer.",
  evening: "plum",
  shot: "novel",
  alt: "A chapter conversation in Hanoki, next to a character sheet for Mara, who repairs old maps",
  partsHeading: "Room for a whole book",
  parts: [
    {
      title: "The chapter and the character sheet, side by side",
      body: "Split the window and keep your notes on Mara open while you talk through her scene. Notes link to each other with double brackets, so a place or a person is always one click away.",
    },
    {
      title: "A second opinion that knows the story",
      body: "Type @ to bring a note or another chat into the conversation. The model can open your outline or a character sheet when it needs it, so you don't have to paste it in again.",
    },
    {
      title: "A voice you set once",
      body: "Give each chat its own system prompt: the tense, the narrator, the words you never want to see. Raise the temperature for loose ideas and lower it for line edits, on models that allow it.",
    },
    {
      title: "Out again whenever you like",
      body: "Notes are written in Markdown, and any chat can be exported as Markdown or PDF. The manuscript is yours, and so is the choice to finish it somewhere else.",
    },
  ],
  picture: {
    src: "/app/workflow.webp",
    alt: "A workflow in Hanoki that drafts a reply, reviews it, then rewrites it",
    width: 1800,
    height: 512,
    title: "Draft, review, rewrite",
    body: "Draw the steps you'd take anyway and let a scene go through all of them. One model can write, a stricter one can read it, and the first can try again with the notes.",
  },
  startHeading: "First lines to try",
  startNote:
    "Ask for questions and options as often as you ask for prose. It keeps the voice yours.",
  starts: [
    {
      title: "Find the gap in a character",
      prompt:
        "Here is my character sheet. Ask me five questions about her that I haven't answered, one at a time.",
    },
    {
      title: "Get unstuck",
      prompt:
        "This scene stops when he opens the letter. Give me four things it could say, each of which changes a different part of the plot.",
    },
    {
      title: "Edit without losing your voice",
      prompt:
        "Point out the three weakest sentences in this passage and say why. Don't rewrite them.",
    },
  ],
  faq: [
    {
      q: "Which AI model is best for writing fiction?",
      a: "It depends on the voice you want, and it changes with every release. Hanoki works with models from Anthropic, OpenAI, Google, Mistral, DeepSeek and others, so you can put the same scene to two of them and keep the one you like.",
    },
    {
      q: "Does Hanoki own or train on my writing?",
      a: "No. There is no Hanoki server, so we never see it. When you send a message it goes to the model provider you chose, and their terms apply. With a local model it doesn't leave your computer.",
    },
    {
      q: "Can it hold a whole novel?",
      a: "Your library can. A model can only read so much at once, so work a chapter at a time and bring in the outline and the characters that matter to the scene.",
    },
    {
      q: "Does it cost anything?",
      a: "The app is free. You pay your model provider for what you use with your own API key, or nothing if you run a model on your own computer.",
    },
  ],
};

export const rolePlay: UseCase = {
  path: "/role-play",
  label: "Role-play",
  teaser: "Characters and worlds with any model you like.",
  title: "AI Role-Play App for Mac and Linux, Any Model — Hanoki",
  description:
    "Role-play with AI in a free desktop app. Set the scene once, pick any model, try another turn without losing the first, and keep every story on your computer.",
  heading: "Role-play in a world you keep",
  lede: "Hanoki is a free AI role-play app. Set the scene, choose a model with a good voice, and step in. The story is saved on your own computer.",
  evening: "ember",
  shot: "roleplay",
  alt: "A role-play in Hanoki set in an inn, where a river has just been handed a pencil",
  partsHeading: "The game master's table",
  parts: [
    {
      title: "Set the scene once",
      body: "Write who the characters are, how the world works and how the narrator speaks in the chat's system prompt. It holds for the whole story, and you can change it as the story changes.",
    },
    {
      title: "Keep a book of the world",
      body: "Give every place, person and promise its own note. Type @ to mention one when the party finally goes back to that inn, and the model can look it up.",
    },
    {
      title: "Change the voice in the middle",
      body: "One model is good at banter and another at dread. Switch between them at any turn and the story carries on from the same line.",
    },
    {
      title: "Put words right yourself",
      body: "Edit any reply, the narrator's included. If the innkeeper would never say that, change it, and the next turn follows your version.",
    },
  ],
  picture: {
    src: "/app/map.webp",
    alt: "A map of a conversation in Hanoki where the first question has two different replies",
    width: 1200,
    height: 1081,
    title: "Take the other door",
    body: "Ask for another reply and the first one stays. Go back ten turns, do something braver, and follow that story instead. The map shows every path you have tried.",
  },
  startHeading: "Scenes to begin with",
  startNote: "Paste one into the system prompt of a new chat, change the details, and say hello.",
  starts: [
    {
      title: "The inn at the edge of the map",
      prompt:
        "You narrate a gentle fantasy. I am a baker who took a wrong turn. Describe what I sense, play everyone I meet, and never decide what I do.",
    },
    {
      title: "Night train",
      prompt:
        "A mystery on a sleeper train, 1931. Keep a secret list of who did it and why. Give me one clue in each scene and answer only what I ask about.",
    },
    {
      title: "A hard conversation, first",
      prompt:
        "Play my landlord, polite but unwilling. I want to practise asking for a repair. Afterwards, step out of character and tell me what worked.",
    },
  ],
  faq: [
    {
      q: "Which models work for role-play?",
      a: "Any that Hanoki can reach: Anthropic, OpenAI, Google, Mistral, DeepSeek and others, the wide choice on OpenRouter, or a local model through Ollama. You can switch in the middle of a story.",
    },
    {
      q: "Is there a message limit?",
      a: "Not from Hanoki. Your model provider sets its own limits and prices, and a local model has none.",
    },
    {
      q: "Who can read my stories?",
      a: "They are saved on your computer and there is no Hanoki server. Each message goes to the model provider you chose, unless you use a local model.",
    },
    {
      q: "Are there content rules?",
      a: "Hanoki doesn't add its own, but every model and provider has rules, and those apply to what you send them.",
    },
  ],
};

export const journal: UseCase = {
  path: "/journal",
  label: "Journaling",
  teaser: "Pages of your own, and help only when you ask.",
  title: "Private Journal App With AI for Mac and Linux — Hanoki",
  description:
    "Keep a private journal on your own computer, with AI only when you ask for it. Write in a calm desktop app, link your pages, use any model. Free, no account.",
  heading: "A journal that stays on your computer",
  lede: "Hanoki is a free journal app with AI close by. Write on your own first. Nothing is sent to a model until you ask.",
  evening: "moss",
  shot: "journal",
  alt: "A journal page in Hanoki called Small good things, with a line for each day of the week",
  partsHeading: "Quiet by default",
  parts: [
    {
      title: "A page, and nothing else",
      body: "Notes open as clean pages with headings, lists, tasks and tables. There are no streaks to keep and nobody to share with.",
    },
    {
      title: "Pages that know each other",
      body: "Link one page to another with double brackets, and see which pages point back. A small note about a walk can lead to the book you were reading that week.",
    },
    {
      title: "Talk it through when you want to",
      body: "Open a chat beside the page and type @ to share that one entry. The model can then read it, and nothing goes anywhere before that.",
    },
    {
      title: "Find that one evening",
      body: "Search looks inside your notes and chats. Folders keep the journal apart from the recipes and the travel plans.",
    },
  ],
  picture: {
    src: "/app/models.webp",
    alt: "The model picker in Hanoki, listing models from several providers",
    width: 1400,
    height: 875,
    title: "Keep it all at home",
    body: "Run a model on your own computer with Ollama and even the conversations about your journal stay there. For lighter things, pick a cloud model from the same list.",
  },
  startHeading: "Small ways to begin",
  startNote: "None of these need a model. If you'd like a reply, bring the page into a chat.",
  starts: [
    {
      title: "Small good things",
      prompt: "One line a day about something that went right, however minor. Read it on Sunday.",
    },
    {
      title: "Untangle a noisy week",
      prompt:
        "Here is everything on my mind. Sort it into what I can do, what I can ask for, and what I can put down. Don't give advice yet.",
    },
    {
      title: "Look back kindly",
      prompt:
        "These are my entries from this month. What did I keep coming back to? Quote my own words.",
    },
  ],
  faq: [
    {
      q: "Is my journal private?",
      a: "It is saved in a database file on your own computer, with no account and no Hanoki server. The file itself isn't encrypted by Hanoki, so protect your computer with a password and disk encryption, as you would for anything personal.",
    },
    {
      q: "Does the AI read everything I write?",
      a: "No. A note is sent to a model only when you bring it into a chat or let a chat look through your library.",
    },
    {
      q: "Can I use it without AI?",
      a: "Yes. Notes, links, folders and search work without a model or an API key, and without a connection.",
    },
    {
      q: "Does it sync to my phone?",
      a: "No. Hanoki runs on Mac and Linux, and your library stays on the computer you wrote it on.",
    },
  ],
};

export const useCases = [writing, rolePlay, journal];
