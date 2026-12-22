Premium Pickup & Transport and Public Speaking: hidden by the owner on 2026-12-21, not deleted.
GitHub Pages does not publish folders that start with an underscore, so these cannot be opened by URL.

To bring them back: move the pages up to the top folder, then restore the About menu, footer, contact
checkbox, sitemap, advisory and Mastermind links, and Little Ace's thoughts (see the commit that added this
folder), and turn off HIDDEN_TOPICS in Little Ace's engine. The two home-page tiles were:

      <li class="alsotile"><a class="alsotile__link" href="premium-pickup-transport.html"><span class="alsotile__ico"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-car"></use></svg></span>
        <h3>Premium Pickup & Transport</h3><p>When you need someone professional and reliable to take you, your client, or delivery where it needs to go in style.</p></a></li>
      <li class="alsotile"><a class="alsotile__link" href="public-speaking.html"><span class="alsotile__ico"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-megaphone"></use></svg></span>
        <h3>Public Speaking</h3><p>Engaging keynotes and masterclasses on resilience, personal development, and the benefits of networking, or on a topic of your choosing.</p></a></li>

Clawed Club: hidden on 2026-12-22, not deleted. To bring it back, move clawed-club.html, ember-tear.js and
assets/ back to the same paths at the top level, and undo the commit that hid it. The two home-page
sections were:

<!-- ══════════════ 10b. ENDORSES, SUPPORTS AND ADVISES ══════════════
     Same white box as the strip above. Add a club: copy an <li> and drop its logo in assets/images/logos/. -->
<section class="logos logos--ally" hidden style="display:none" aria-label="Clubs and groups Ace endorses, supports and advises">
  <div class="wrap">
    <h2 class="h3 about__tag logos__h ll">Ace endorses, supports and advises</h2>
    <ul class="logos__row lit">
      <li class="logos__tile"><a class="logos__link" href="https://space-wize-enterprise.github.io/Clawed-Club/" target="_blank" rel="noopener noreferrer" aria-label="Clawed Club (opens in a new tab)"><img src="assets/images/logos/clawed-club.webp" alt="Clawed Club" width="640" height="640" loading="lazy"></a></li>
      <li class="logos__about">Clawed Club is an AI coding club for ages 16 to 24. It starts with Zoom calls and moves to in-person meetings once it reaches 8 members.</li>
    </ul>
  </div>
</section>

<!-- Clawed Club: a smaller copy of the I-AM band, with the club's own icon. -->
<section class="circle circle--club" aria-labelledby="club-h">
  <div class="wrap">
    <div class="circle__band">
      <p class="circle__mark"><img src="assets/images/clawed-club-icon.png" alt="Clawed Club" width="512" height="512" loading="lazy" decoding="async"></p>

      <div class="circle__copy">
        <h2 class="circle__h" id="club-h">Clawed Club</h2>
        <p>Owned and supported by Ace.</p>
        <p>Created, manages and operated by SpaceWize and T.Q.o.H</p>
      </div>

      <div class="circle__side">
        <a class="btn club__btn" href="clawed-club.html">Learn More</a>
      </div>
    </div>
  </div>
</section>
