import { TIKTOK } from "./content";
import { guess, useLanguage } from "./lang";

/** What people agree to, and what happens to what they share. Keep it true: if the site starts doing something new, it goes in here. */
export function Rules() {
  useLanguage(guess());
  return (
    <main className="rules">
      <div>
        <h1>House rules and privacy</h1>
        <p>Moon Squad is Brent's community. It's for people 18 and over. Joining means you're fine with what's on this page.</p>
        <h2>House rules</h2>
        <ul>
          <li>Be good to people. Roasting's fine when they're laughing too.</li>
          <li>No hate, threats, stalking, scams or creeps. No second warning for those.</li>
          <li>Be yourself. Don't ride under somebody else's name.</li>
          <li>Only share pictures, words and music that are yours to share. Nothing sexual, and nobody under 18.</li>
          <li>What people share here stays here.</li>
        </ul>
        <p>You can report any message, note or picture. Brent sees every report, and he can take things down and show people the trail.</p>
        <h2>What the site keeps</h2>
        <ul>
          <li>What you told Tyrone when you joined, and anything you add later. Your password is scrambled, so nobody can read it.</li>
          <li>Your spot on the world map, if you pin it yourself. It's rounded to about a kilometre before it leaves your phone, so the exact one never gets here, and it doesn't follow you. Take the pin out or switch your light off and it's deleted.</li>
          <li>Not how you're holding your phone. If you let Georgie feel it move, that's worked out on your phone and never sent anywhere.</li>
          <li>Whether you've got the site open right now. While you're on your home screen, other members can see that you're on, so they can send Georgie over. It's one line that's written over each time, so there's no list of when you've been on before. Switch off Other people's Georgies can drop by in Settings and nobody's shown it.</li>
          <li>Georgie's diary: what each page is a picture of, like who visited or what hatched. Only you and Tyrone can see it. The drawing's done on your phone. Anything in it about how you held your phone is kept on your phone and nowhere else.</li>
          <li>What you post: campfire messages, photos, files, stickers, voice messages, notes, votes and high fives.</li>
          <li>Your playground, Georgie's house and what's on his shelves, your card, what you're carrying in Moon Club, and which critters Georgie has made friends with.</li>
          <li>Georgie's habits, and what he goes by to pick them up: how many days you've been here late at night or early in the morning, and how often you've used some of the apps. Members can see the habits. The counts, and where he got each one, are only ever shown to you.</li>
          <li>Your conversations with Tyrone, and the notes he keeps about you. You can read, fix or wipe those notes in the Memory app.</li>
          <li>Pictures you make in the Nightkiln, what you asked for, and any photo or sketch you gave it to go by. They're private till you share them or pin them up. Brent can see who asked for what, at which size and what it cost, because he pays for each one.</li>
          <li>Videos Tyrone writes for you: what you asked for and the code he wrote. The video itself is filmed on your phone and stays there until you save or share it. Brent can see who asked for what and what it cost. If you say what you thought of one, that's kept with it, and Tyrone uses it to make better ones.</li>
          <li>Translations of campfire messages, so the next person to ask gets them right away. They go when the message goes.</li>
          <li>The names of files you hand Tyrone. The files themselves aren't kept here. They go to xAI so he can open them, and they're deleted there after 30 days, or right away when you forget the conversation or leave for good. Documents he writes are part of your conversation with him.</li>
          <li>Your bulletin board: the notes, photos, drawings and everything else on it, and the stickers people leave. The whole squad can see it. A photo you take down goes back to being private.</li>
          <li>Your wallpapers and icon style. A photo you use as a wallpaper is only ever shown to you, and it's off the site as soon as you take it down. The stars over your town are worked out from the town, region or country you gave, and nobody else is told which.</li>
          <li>Any roles Brent gives you, and the colour of your campfire messages. Everybody can see those.</li>
          <li>What you react to at the campfire. Everybody there can see who reacted, and that you're writing while you type.</li>
          <li>The last campfire message you were shown, so it opens where you left off. Nobody else can see how far you've read.</li>
          <li>Quick answers you write yourself, and the six reactions you like best. Only you see those.</li>
          <li>Goals and notes you put under his chat. Nobody but you and Tyrone sees them.</li>
          <li>What happens in the public chat of a TikTok LIVE that the site is watching: names, TikTok handles, comments, likes, shares, follows, each gift with its price and time, the level somebody's reached in the host's Fan Club and their gifter level, and for a battle, the score, who was in it and who joined in. A small copy of the picture each of them has on TikTok is kept too, and only members see it.</li>
          <li>What TikTok shows everybody about somebody who's been in one of those LIVEs, when a member taps their name: their picture, bio, and how many followers, follows, likes and videos they have. It's looked up again when it's a day old. A private account's isn't kept, and nobody who's hiding here has one.</li>
          <li>Draws you run or are in: your name or handle, how many entries you had, and which numbers. The squad can see those, because that's how anybody can check a draw was fair.</li>
          <li>Your points, eggs and scores, where Georgie's been, who he's visited and what the two of them did, and how far you got in an episode.</li>
          <li>What you send in Help, with any picture you add and what device you're on if you leave that switched on. If you write from outside because you can't get in, your email address is kept with it so Brent can answer.</li>
          <li>A copy of all of this, made every night in case something breaks. Each one is locked, kept for 14 days and then deleted. Only Brent can open one, and only to put the site back.</li>
          <li>A record of errors, so they can be fixed. It says what kind of device it was, not whose.</li>
        </ul>
        <h2>Who sees it</h2>
        <ul>
          <li>Everybody in the squad can see a spot you've pinned on the map. If you haven't, your light sits at a random spot in the state or country you show, and it says so.</li>
          <li>Members see your page and what you post. Your birthday and town only show if you switch them on, and you can switch off any handle.</li>
          <li>Brent can see your answers, except the notes Tyrone keeps, your conversations with Tyrone, your email and your year of birth. He runs the database, so he could look those up if he had to, for a safety problem for example.</li>
          <li>Nothing here is sold, and there are no ads or ad trackers.</li>
        </ul>
        <h2>Who helps run it</h2>
        <ul>
          <li>Vercel runs the site and Neon keeps the database.</li>
          <li>xAI does Tyrone's thinking. What you say to him goes there, along with his notes on you, your goals and notes, your LIVE totals and what you've said about your LIVEs if you go LIVE, pictures, drawings and files you show him, and recent campfire talk when he's called over. It also makes the pictures: the Nightkiln sends it your description, and any photo, sketch or picture you asked it to work from, and nothing else about you. When you ask for a video, it gets what you asked for, and nothing else about you. When Tyrone looks something up, xAI does the searching, on the web or on X, from your question and roughly where you are (your country and region, if you gave them). When you tap Translate, it gets that one message.</li>
          <li>Resend delivers emails: codes, and Brent's answers to people who couldn't get in. Cloudflare stores the story videos, photos, pictures and files, and the locked nightly copies.</li>
          <li>If you use Discord to come in, Discord tells the site who you are and nothing else.</li>
          <li>The squad's own GIFs come from this site. If Brent switches on the bigger library, those pictures come from KLIPY, who can see that somebody asked for one, but not your name.</li>
          <li>Who your friends are, who you've asked and who you've blocked are kept so friends can work. Only you see them, and nobody's told when you say no, stop being friends or block them. Friends can see when you're on, unless you turn that off in Settings.</li>
          <li>Private messages are only between friends who've both passed the age check. Groups are for people who've passed it too, and everybody in one can see who else is there and what's said from when they joined. If somebody makes a plan in either, the site keeps what it's called, when it is and who said they're coming, and everybody in that chat can see it. The date of birth you give there is checked and thrown away; the site keeps whether you passed. Messages, with their pictures and files, are kept on the site and in its locked nightly copy, and they aren't end-to-end encrypted. Tyrone never gets them. Brent sees one only if somebody reports it and picks it. What's in a message you take back is wiped after 30 days, a report is kept for up to 180 days after it's dealt with, and deleting your account takes your conversations, and what you said in groups, with it.</li>
          <li>What a message said before you fixed it is kept for 30 days, so it can still be reported, and then it's wiped. A background you hang for a chat is seen by whoever's in it, unless you pick Only me. Nobody but you sees which chats you've pinned. Names you give your critters are seen by anybody who visits your page or your playground.</li>
          <li>YouTube, TikTok and Spotify only load when you press play or open one, and then they know you did. The picture and title on a link at the campfire are fetched by the site, so they never hear from your phone.</li>
          <li>Brent's PayPal link opens PayPal, away from here. This site never sees or keeps anything about a payment.</li>
        </ul>
        <h2>Cookies</h2>
        <p>There's one that keeps you signed in, and one that remembers a Discord login. Your drafts and settings are kept on your own device. That's all of them.</p>
        <h2>Leaving</h2>
        <p>Settings, then Delete my account. Your account, messages, pictures, tickets, conversations, notes and scores are deleted from the site straight away and can't be brought back. What you typed in a TikTok LIVE stays in that LIVE's receipt under your TikTok name, unless you ask Brent to remove it.</p>
        <p>The locked nightly copies from before you left are gone within 15 days. If the site ever has to go back to one, you're left out of it, and so is anything you'd wiped, like a conversation or your memory page.</p>
        <h2>Asking about any of this</h2>
        <p>Open Help and send Brent a ticket, or message him on <a href={TIKTOK}>TikTok</a>. He'll see it.</p>
        <p className="soft">Last changed January 2, 2027.</p>
        <a className="b pri" href="/">Back to the porch</a>
      </div>
    </main>
  );
}
