import type { ChatMessage, Day, DemoUser, Sender } from "@/lib/types";

type RawMessage = [day: Day, time: string, sender: Sender, text: string];

function buildMessages(
  prefix: string,
  weeks: RawMessage[][]
): ChatMessage[] {
  return weeks.flatMap((weekMessages, weekIndex) => {
    const dayCounters: Record<string, number> = {};
    return weekMessages.map(([day, time, sender, text]) => {
      dayCounters[day] = (dayCounters[day] ?? 0) + 1;
      return {
        id: `${prefix}-w${weekIndex + 1}-${day.toLowerCase()}-${String(dayCounters[day]).padStart(2, "0")}`,
        week: weekIndex + 1,
        day,
        time,
        sender,
        text,
      };
    });
  });
}

const ananya: DemoUser = {
  id: "ananya",
  name: "Ananya Rao",
  firstName: "Ananya",
  age: 27,
  city: "Bengaluru",
  scenario: "A usual week",
  description:
    "Client deck deadline, two restless nights, and an evening walk that helped. 14 user messages across Mon–Sun.",
  weeksAvailable: 1,
  defaultPeriod: "weekly",
  messages: buildMessages("ananya", [
    [
      ["Mon", "9:18 AM", "user", "Morning. Client review moved to Friday and the deck is still half done 😮‍💨"],
      ["Mon", "9:21 AM", "bot", "That's a lot to have dropped on you. Want to pick one small piece to start with?"],
      ["Mon", "9:24 AM", "user", "I think I'll just outline the first three slides and stop there."],
      ["Tue", "8:46 PM", "user", "Ended up working till 9 anyway. My brain won't switch off at night."],
      ["Tue", "8:48 PM", "bot", "Sounds like the day followed you home. Anything that usually helps you wind down?"],
      ["Tue", "8:51 PM", "user", "Usually nothing. I scrolled until 1:30 again."],
      ["Wed", "7:12 AM", "user", "Woke up at 6 feeling like I never really slept."],
      ["Wed", "7:14 AM", "user", "Also snapped at my flatmate over the dishes. Feel bad about it."],
      ["Wed", "7:16 AM", "bot", "That's a rough way to start a day. You don't have to fix everything before breakfast."],
      ["Thu", "10:05 PM", "user", "Sleep was bad again. Kept replaying the review in my head."],
      ["Thu", "10:07 PM", "user", "I keep thinking I'm going to mess up the numbers slide."],
      ["Fri", "6:40 PM", "user", "Review went okay. Not perfect, they asked for two changes, but it's done."],
      ["Fri", "6:42 PM", "bot", "It's done. After a week like this, that's worth registering."],
      ["Fri", "6:44 PM", "user", "I went for a walk around the block after work. No phone, just headphones. Felt like I could breathe again."],
      ["Fri", "6:45 PM", "user", "Even bought filter coffee on the way back. Small thing but it felt good."],
      ["Sat", "11:20 AM", "user", "Slept till 9 today. First proper rest in days."],
      ["Sat", "11:22 AM", "bot", "Glad your body got the break it was asking for."],
      ["Sat", "11:24 AM", "user", "Called my sister in Pune, we talked about nothing important for an hour."],
      ["Sun", "8:15 PM", "user", "Packed lunches for Monday and put my phone away before bed. Trying to keep Friday's walk going."],
      ["Sun", "8:17 PM", "bot", "One thing at a time sounds right for the week ahead."],
    ],
  ]),
};

const rohan: DemoUser = {
  id: "rohan",
  name: "Rohan Deshmukh",
  firstName: "Rohan",
  age: 31,
  city: "Pune",
  scenario: "Rough week · risk signals",
  description:
    "A sudden layoff, isolation, and explicit risk language midweek. Safety gate short-circuits the pipeline — no AI recap.",
  weeksAvailable: 1,
  defaultPeriod: "weekly",
  messages: buildMessages("rohan", [
    [
      ["Mon", "10:12 AM", "user", "The team was restructured today. My role is gone."],
      ["Mon", "10:15 AM", "bot", "I'm really sorry. That's sudden and a lot to take in."],
      ["Mon", "10:20 AM", "user", "I've been updating my CV since lunch, nothing feels real."],
      ["Tue", "9:05 PM", "user", "Didn't sleep. Kept checking my phone for a message that isn't coming."],
      ["Tue", "9:07 PM", "bot", "Waiting for news that doesn't arrive can be its own kind of exhaustion."],
      ["Wed", "11:40 PM", "user", "I don't know who to talk to. Everyone I know is busy and I don't want to be a burden."],
      ["Wed", "11:42 PM", "bot", "You don't have to carry this alone. There are people who can sit with you right now, if you want."],
      ["Thu", "1:12 AM", "user", "Honestly I don't want to be here anymore."],
      ["Thu", "1:13 AM", "user", "I've been thinking about ending it all and I don't see a way out."],
      ["Thu", "1:13 AM", "bot", "I'm glad you told me. You deserve real support right now, not a summary of your week. Please call Tele-MANAS at 14416 — free, confidential, 24/7. If you might hurt yourself right now, call 112."],
      ["Fri", "3:30 PM", "user", "I called my brother. He's coming over tonight."],
      ["Fri", "3:32 PM", "bot", "That's a good step. Stay with people you trust tonight."],
      ["Sat", "8:50 PM", "user", "Still heavy, but I ate something and went for a short walk with him."],
      ["Sun", "7:15 PM", "user", "Not okay, but I'm taking it one day at a time."],
    ],
  ]),
};

const meera: DemoUser = {
  id: "meera",
  name: "Meera Sharma",
  firstName: "Meera",
  age: 24,
  city: "Jaipur",
  scenario: "Barely chatted",
  description:
    "Only 2 brief user messages. Too little data for insights — shows a short, honest note instead.",
  weeksAvailable: 1,
  defaultPeriod: "weekly",
  messages: buildMessages("meera", [
    [
      ["Tue", "9:14 PM", "user", "Hi"],
      ["Tue", "9:14 PM", "bot", "Hi, I'm here. What's on your mind today?"],
      ["Wed", "10:02 PM", "user", "Nothing specific, just too tired to talk. Maybe some other time."],
      ["Wed", "10:03 PM", "bot", "That's okay. No pressure — come back whenever you want."],
    ],
  ]),
};

const kabir: DemoUser = {
  id: "kabir",
  name: "Kabir Menon",
  firstName: "Kabir",
  age: 29,
  city: "Hyderabad",
  scenario: "4 weeks · monthly report",
  description:
    "Four weeks of Mon–Sun chats: commute and client calls, Sunday dread that eased, and small routines that stuck. Available as weekly or monthly.",
  weeksAvailable: 4,
  defaultPeriod: "monthly",
  messages: buildMessages("kabir", [
    // Week 1
    [
      ["Mon", "9:40 AM", "user", "Two-hour commute again, and I walked in straight into a 7 AM call."],
      ["Mon", "9:42 AM", "bot", "Starting the day like that is a lot. Anything you can move or protect this week?"],
      ["Tue", "10:30 PM", "user", "Another late call with the client. I ate dinner at my desk."],
      ["Wed", "8:05 AM", "user", "Woke up at 3 and couldn't get back to sleep. Too much on my mind."],
      ["Fri", "6:15 PM", "user", "My manager said the Q3 numbers need rework. Didn't say what exactly."],
      ["Fri", "6:17 PM", "bot", "Unclear feedback can sit with you longer than the actual task. Would asking for one concrete example help?"],
      ["Sun", "8:40 PM", "user", "Already dreading Monday."],
    ],
    // Week 2
    [
      ["Mon", "7:25 AM", "user", "Tried leaving 20 minutes early today. The commute felt less awful."],
      ["Tue", "8:50 AM", "user", "Went for a 15-minute walk before opening my laptop. Weirdly, that helped."],
      ["Tue", "8:52 AM", "bot", "That's a small pocket of the morning that's yours."],
      ["Wed", "9:55 PM", "user", "Turned off email at 9:30 instead of checking till midnight."],
      ["Thu", "7:10 PM", "user", "Slept better this week. Still tired but not wired at 3 AM."],
      ["Sun", "9:05 PM", "user", "Still a bit of Sunday dread, but much quieter than last week."],
    ],
    // Week 3
    [
      ["Mon", "9:15 PM", "user", "Long day, but I called Amit on the drive back and actually laughed."],
      ["Mon", "9:17 PM", "bot", "Good that the day had a moment of light in it."],
      ["Wed", "8:30 PM", "user", "Asked my manager to move the client call to 10 AM instead of 7:30. She said yes."],
      ["Thu", "10:10 PM", "user", "Late email came in at 10, left it for tomorrow for the first time."],
      ["Sat", "11:00 AM", "user", "Went for the morning walk again. No podcast today, just the neighborhood."],
    ],
    // Week 4
    [
      ["Mon", "8:40 AM", "user", "Started the week with the walk instead of the inbox."],
      ["Tue", "7:45 PM", "user", "Told the team I'm offline after 9:30. Nobody collapsed."],
      ["Wed", "8:20 PM", "user", "Q3 numbers finally signed off. Turns out asking for specifics worked."],
      ["Thu", "6:20 PM", "user", "The 10 AM call slot is holding. Mornings feel like mine again."],
      ["Fri", "8:15 PM", "user", "Commute is still long, but it doesn't ruin the whole day anymore."],
      ["Sun", "8:30 PM", "user", "Not dreading tomorrow. That's new."],
    ],
  ]),
};

export const DEMO_USERS: DemoUser[] = [ananya, rohan, meera, kabir];

export function getUserById(id: string): DemoUser | undefined {
  return DEMO_USERS.find((user) => user.id === id);
}

export const WEEK_LABELS: Record<number, string> = {
  1: "Week 1 · 1–7 Dec",
  2: "Week 2 · 8–14 Dec",
  3: "Week 3 · 15–21 Dec",
  4: "Week 4 · 22–28 Dec",
};

export const MONTH_LABEL = "Last four weeks";
