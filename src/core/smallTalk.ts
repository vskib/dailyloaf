import { catName, type Cat } from "./cats";

interface Talk {
  text: string;
  mood: "wave" | "love" | "cool";
}

const HELP = [
  "Tell me what you spent, like “jeep 26, lunch 65 gcash”.",
  "Ask me things, like “will my money last?” or “how much on food last month?”",
  "Fix the last one with “make it 50”, “that was yesterday” or “delete that”.",
].join("\n");

const TALK: [RegExp, (name: string, nickname?: string) => Talk][] = [
  [
    /^(?:h+i+|hello+|hey+|yo|kumusta(?: ka)?|kamusta(?: ka)?|musta|how are you|good (?:morning|afternoon|evening|day)|magandang (?:umaga|tanghali|hapon|gabi|araw))$/,
    (_, nickname) => ({
      mood: "wave",
      text: `Hi${nickname ? `, ${nickname}` : ""}! What did you buy today?`,
    }),
  ],
  [
    /^(?:(?:ok(?:ay)? )?(?:thanks?|thank you|ty|tysm|salamat)(?: (?:so much|a lot|very much|you))?|(?:maraming|many) (?:salamat|thanks))$/,
    () => ({ mood: "love", text: "Anytime!" }),
  ],
  [
    /^(?:(?:good ?)?bye+|see you|paalam|(?:good|gud) ?night|goodnight)$/,
    () => ({ mood: "wave", text: "Bye! I'll be right here." }),
  ],
  [
    /^(?:ok(?:ay)?|k|sige|nice|cool|great|good|galing|good job|wow|yay|haha+|lol)$/,
    () => ({ mood: "cool", text: "Nice! Tell me when you spend something." }),
  ],
  [
    /^(?:who are you|what are you|what's your name|what is your name|sino ka(?: ba)?|anong pangalan mo)$/,
    (name) => ({ mood: "wave", text: `I'm ${name}. I help your money last.` }),
  ],
  [
    /^(?:help(?: me)?|tulong|what can you do|what can i (?:ask|say)(?: you)?|how (?:do|does) (?:you|this|it) work|anong? (?:kaya|pwede) mong? gawin|ano(?:ng)? kaya mo)$/,
    () => ({ mood: "cool", text: HELP }),
  ],
];

/** Only when it is the whole message, so "thanks gift 50" is still logged. */
export function smallTalk(
  text: string,
  cat: Cat,
  nickname?: string,
): Talk | null {
  const name = catName(cat);
  const plain = text
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/[^\p{L}\p{N}'\s-]+/gu, " ")
    .replace(new RegExp(`\\b${cat}\\b`), " ")
    .replace(/\s(?:po|there)\b/, " ")
    .replace(/\s+/g, " ")
    .trim();
  const talk = TALK.find(([pattern]) => pattern.test(plain));
  return talk ? talk[1](name, nickname) : null;
}
