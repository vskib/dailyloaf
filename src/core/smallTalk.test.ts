import { expect, it } from "vitest";
import { smallTalk } from "./smallTalk";

it.each(["hi", "Hello!", "hey luna", "kumusta", "good morning"])("%s", (t) =>
  expect(smallTalk(t, "luna", "James")).toMatchObject({
    mood: "wave",
    text: expect.stringContaining("James"),
  }),
);
it("says who it is", () =>
  expect(smallTalk("who are you?", "luna")!.text).toBe(
    "I'm Luna. I help your money last.",
  ));
it("thanks", () => expect(smallTalk("salamat", "yuki")!.text).toBe("Anytime!"));
it("help gives an example of each", () => {
  const { text } = smallTalk("what can you do?", "yuki")!;
  for (const example of ["jeep 26", "will my money last?", "make it 50"])
    expect(text).toContain(example);
});
it.each(["hi-c juice 20", "thanks gift 50", "ok lunch 65", "hello kitty bag"])(
  "only whole messages: %s",
  (t) => expect(smallTalk(t, "yuki")).toBeNull(),
);
it.each(["hi", "good morning"])("%s without a nickname", (t) =>
  expect(smallTalk(t, "yuki")!.text).not.toMatch(/undefined|,!/),
);
it.each(["bye", "good night", "ok", "nice", "salamat po", "thank you yuki!"])(
  "answers %s",
  (t) => expect(smallTalk(t, "yuki")).not.toBeNull(),
);
it("hi to another cat may be a person", () =>
  expect(smallTalk("sumi", "luna")).toBeNull());
