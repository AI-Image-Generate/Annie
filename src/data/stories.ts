import { L } from "../core";
import type { Text } from "../core";

export interface Choice {
  readonly label: Text;
  readonly to: string;
}
export interface Scene {
  readonly id: string;
  readonly text: Text;
  readonly choices: readonly Choice[];
  /** Present only on an ending scene. */
  readonly lesson?: Text;
}
export interface Story {
  readonly id: string;
  readonly title: Text;
  readonly ref: string;
  readonly emoji: string;
  readonly hue: number;
  readonly blurb: Text;
  readonly start: string;
  readonly scenes: readonly Scene[];
}

const samaritan: Story = {
  id: "samaritan",
  title: L("The Good Samaritan", "好撒玛利亚人", "ভালো শমরীয়"),
  ref: "Luke 10:25–37",
  emoji: "🫶",
  hue: 30,
  blurb: L("Annie finds a hurt traveller on the road.", "安妮在路上发现一位受伤的旅人。", "অ্যানি পথে এক আহত পথিককে দেখতে পায়।"),
  start: "road",
  scenes: [
    {
      id: "road",
      text: L(
        "Annie is walking the long road to Jericho to visit a friend. Suddenly she sees a man lying hurt beside the road.",
        "安妮走在去耶利哥探望朋友的长路上。忽然,她看见路边躺着一位受伤的人。",
        "অ্যানি বন্ধুর সাথে দেখা করতে যিরীহোর লম্বা পথ ধরে হাঁটছিল। হঠাৎ সে দেখল পথের পাশে একজন আহত মানুষ পড়ে আছে।",
      ),
      choices: [
        { label: L("Go and help him", "过去帮助他", "গিয়ে সাহায্য করো"), to: "help" },
        { label: L("Walk past", "走过去", "পাশ কাটিয়ে যাও"), to: "pass" },
      ],
    },
    {
      id: "pass",
      text: L(
        "Annie hurries on, but she hears the man groan behind her. Her heart feels heavy.",
        "安妮匆匆走开,却听见身后传来那人的呻吟。她的心沉甸甸的。",
        "অ্যানি তাড়াতাড়ি এগিয়ে যায়, কিন্তু পেছনে লোকটির কাতরানি শোনে। তার মন ভারী হয়ে যায়।",
      ),
      choices: [
        { label: L("Turn back", "转身回去", "ফিরে যাও"), to: "help" },
        { label: L("Keep walking", "继续往前走", "হেঁটে চলো"), to: "end_pass" },
      ],
    },
    {
      id: "end_pass",
      text: L("Annie walked on, and the man stayed alone by the road.", "安妮继续前行,那人仍独自躺在路边。", "অ্যানি এগিয়ে গেল, আর লোকটি পথের ধারে একাই পড়ে রইল।"),
      choices: [],
      lesson: L(
        "Loving our neighbour means stopping when someone needs us. It is never too late to turn back. Try again!",
        "爱邻舍,就是在别人需要时停下脚步。回头永远不晚。再试一次吧!",
        "প্রতিবেশীকে ভালোবাসা মানে কেউ বিপদে পড়লে থেমে যাওয়া। ফিরে আসতে কখনও দেরি হয় না। আবার চেষ্টা করো!",
      ),
    },
    {
      id: "help",
      text: L(
        "Annie kneels beside him. “Don't worry, I'm here,” she says. She gives him water and bandages his wounds.",
        "安妮跪在他身旁。“别担心,我在这里。”她给他水喝,并包扎他的伤口。",
        "অ্যানি তার পাশে হাঁটু গেড়ে বসে। “চিন্তা কোরো না, আমি আছি,” সে বলে। সে তাকে পানি দেয় ও ক্ষত বেঁধে দেয়।",
      ),
      choices: [{ label: L("Take him to the inn", "带他去客店", "তাকে সরাইখানায় নিয়ে যাও"), to: "inn" }],
    },
    {
      id: "inn",
      text: L(
        "She lifts him onto her donkey and walks him to an inn. The innkeeper looks worried about who will pay.",
        "她扶他骑上自己的驴,带他到一家客店。店主担心谁来付钱。",
        "সে তাকে নিজের গাধার পিঠে তুলে সরাইখানায় নিয়ে যায়। সরাইওয়ালা চিন্তিত, খরচ কে দেবে?",
      ),
      choices: [
        { label: L("Pay for his care", "替他付费照顾", "তার যত্নের খরচ দাও"), to: "end_good" },
        { label: L("Slip away quietly", "悄悄离开", "চুপচাপ চলে যাও"), to: "end_ok" },
      ],
    },
    {
      id: "end_good",
      text: L(
        "Annie pays the innkeeper and promises to come back to check on him.",
        "安妮付钱给店主,并答应回来看望他。",
        "অ্যানি সরাইওয়ালাকে টাকা দেয় এবং ফিরে এসে খোঁজ নেওয়ার প্রতিজ্ঞা করে।",
      ),
      choices: [],
      lesson: L(
        "Jesus said, “Go and do likewise.” Real kindness gives time and care, and it brings joy.",
        "耶稣说:“你去照样行吧。”真正的善意付出时间和关爱,也带来喜乐。",
        "যীশু বললেন, “যাও, তুমিও তেমনই করো।” প্রকৃত দয়া সময় ও যত্ন দেয়, আর তা আনন্দ আনে।",
      ),
    },
    {
      id: "end_ok",
      text: L(
        "Annie slips out, and the innkeeper is left to worry about the bill.",
        "安妮悄悄溜走,把账单的烦恼留给了店主。",
        "অ্যানি চুপচাপ বেরিয়ে যায়, আর বিলের চিন্তা সরাইওয়ালার ঘাড়ে পড়ে।",
      ),
      choices: [],
      lesson: L(
        "Kindness is best when we finish what we start. You can go back and try a different choice.",
        "善意最好有始有终。你可以回去,做一个不同的选择。",
        "শুরু করা কাজ শেষ করলেই দয়া সবচেয়ে সুন্দর হয়। তুমি ফিরে গিয়ে অন্য সিদ্ধান্ত নিতে পারো।",
      ),
    },
  ],
};

const zacchaeus: Story = {
  id: "zacchaeus",
  title: L("Zacchaeus in the Tree", "撒该爬树", "গাছে জাক্কেয়"),
  ref: "Luke 19:1–10",
  emoji: "🌳",
  hue: 110,
  blurb: L("A short man climbs a tree to see Jesus.", "一个矮个子爬上树,想看看耶稣。", "এক বেঁটে মানুষ যীশুকে দেখতে গাছে চড়ে।"),
  start: "crowd",
  scenes: [
    {
      id: "crowd",
      text: L(
        "A big crowd fills the streets of Jericho. Everyone wants to see Jesus. Annie notices Zacchaeus, a short tax collector, left at the back. Nobody lets him through.",
        "耶利哥的街上挤满了人,大家都想看耶稣。安妮注意到矮个子的税吏撒该被挤在后面,没人让他过去。",
        "যিরীহোর রাস্তায় বিশাল ভিড়। সবাই যীশুকে দেখতে চায়। অ্যানি দেখে বেঁটে কর-আদায়কারী জাক্কেয় পেছনে পড়ে আছে। কেউ তাকে জায়গা দেয় না।",
      ),
      choices: [
        { label: L("Help him find a place", "帮他找个位置", "তাকে জায়গা খুঁজে দাও"), to: "tree" },
        { label: L("“He cheated people.” Leave him", "“他骗过人。”不管他", "“সে মানুষকে ঠকিয়েছে।” তাকে ছেড়ে দাও"), to: "ignore" },
      ],
    },
    {
      id: "ignore",
      text: L(
        "Annie remembers what people say about him. But she also sees how lonely he looks.",
        "安妮想起人们对他的议论,但她也看到他是多么孤单。",
        "লোকে তার সম্পর্কে যা বলে অ্যানির মনে পড়ে। কিন্তু সে দেখে লোকটি কত একা।",
      ),
      choices: [
        { label: L("Go and help anyway", "还是去帮他", "তবুও গিয়ে সাহায্য করো"), to: "tree" },
        { label: L("Stay in the crowd", "留在人群里", "ভিড়ে থেকে যাও"), to: "end_crowd" },
      ],
    },
    {
      id: "end_crowd",
      text: L(
        "Annie saw Jesus walk by, but she missed the best part of the day.",
        "安妮看见耶稣走过,却错过了这一天最美好的部分。",
        "অ্যানি যীশুকে পাশ দিয়ে যেতে দেখল, কিন্তু দিনের সবচেয়ে সুন্দর অংশটি হারাল।",
      ),
      choices: [],
      lesson: L(
        "Jesus came for everyone, even people others avoid. Try again and give someone a chance!",
        "耶稣为所有人而来,包括被别人躲避的人。再试一次,给别人一个机会吧!",
        "যীশু সবার জন্য এসেছেন, এমনকি যাদের লোকে এড়িয়ে চলে তাদেরও জন্য। আবার চেষ্টা করো, কাউকে সুযোগ দাও!",
      ),
    },
    {
      id: "tree",
      text: L(
        "Annie points to a sycamore tree. Zacchaeus scrambles up and sees Jesus coming. Jesus looks up and says, “Zacchaeus, hurry down, for I must stay at your house today.”",
        "安妮指向一棵桑树。撒该爬了上去,看见耶稣走来。耶稣停下,抬头说:“撒该,快下来!我今天要住在你家里。”",
        "অ্যানি একটি ডুমুর-তুঁত গাছ দেখায়। জাক্কেয় গাছে উঠে যীশুকে আসতে দেখে। যীশু থামেন, ওপরে তাকিয়ে বলেন, “জাক্কেয়, তাড়াতাড়ি নামো! আজ আমি তোমার বাড়িতে থাকব।”",
      ),
      choices: [
        { label: L("Cheer and welcome him", "欢呼,迎接他", "আনন্দ করো, স্বাগত জানাও"), to: "house" },
        { label: L("Grumble with the crowd", "跟着人群抱怨", "ভিড়ের সাথে বিড়বিড় করো"), to: "end_grumble" },
      ],
    },
    {
      id: "end_grumble",
      text: L(
        "The crowd grumbles, “He has gone to be the guest of a sinner.” Annie joins in and misses the joy.",
        "人群嘀咕:“他竟到罪人家里作客。”安妮也跟着抱怨,错过了喜乐。",
        "ভিড় বিড়বিড় করে, “সে এক পাপীর অতিথি হতে গেল।” অ্যানিও তাতে যোগ দেয় এবং আনন্দ হারায়।",
      ),
      choices: [],
      lesson: L(
        "Jesus welcomes people we would never expect. Choose welcome over judging. Try again!",
        "耶稣接纳我们意想不到的人。要选择接纳,而不是论断。再试一次吧!",
        "যীশু এমন মানুষকেও স্বাগত জানান যাদের আমরা কল্পনাও করি না। বিচার না করে স্বাগত জানাও। আবার চেষ্টা করো!",
      ),
    },
    {
      id: "house",
      text: L(
        "At dinner Zacchaeus stands up. “I will give half of what I own to the poor, and pay back four times anything I took!”",
        "晚饭时,撒该站起来说:“我愿把一半家产给穷人,若讹诈了谁,我还他四倍!”",
        "রাতের খাবারে জাক্কেয় উঠে দাঁড়ায়। “আমার সম্পত্তির অর্ধেক আমি গরিবদের দেব, আর যার কাছ থেকে যা নিয়েছি তার চারগুণ ফিরিয়ে দেব!”",
      ),
      choices: [{ label: L("What did Jesus say?", "耶稣怎么说?", "যীশু কী বললেন?"), to: "end_good" }],
    },
    {
      id: "end_good",
      text: L(
        "Jesus said, “Today salvation has come to this house.”",
        "耶稣微笑着说:“今天救恩到了这家。”",
        "যীশু হেসে বললেন, “আজ এই বাড়িতে পরিত্রাণ এসেছে।”",
      ),
      choices: [],
      lesson: L(
        "“For the Son of Man came to seek and to save the lost.” Jesus loves to welcome and change people.",
        "人子来,是要寻找拯救失丧的人。耶稣喜欢接纳人、改变人。",
        "মনুষ্যপুত্র হারানো মানুষকে খুঁজতে ও উদ্ধার করতে এসেছেন। যীশু মানুষকে স্বাগত জানাতে ও বদলে দিতে ভালোবাসেন।",
      ),
    },
  ],
};

export const STORIES: readonly Story[] = [samaritan, zacchaeus];

/** Catch broken links between scenes early (runs once at start-up). */
export function validateStories(stories: readonly Story[]): string[] {
  const problems: string[] = [];
  for (const story of stories) {
    const ids = new Set(story.scenes.map((s) => s.id));
    if (!ids.has(story.start)) problems.push(`${story.id}: missing start scene ${story.start}`);
    for (const scene of story.scenes) {
      for (const choice of scene.choices)
        if (!ids.has(choice.to)) problems.push(`${story.id}/${scene.id}: unknown target ${choice.to}`);
      if (scene.choices.length === 0 && scene.lesson === undefined) problems.push(`${story.id}/${scene.id}: ending has no lesson`);
    }
  }
  return problems;
}
