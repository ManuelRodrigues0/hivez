# Hivez motion opportunity map

## Audit and design direction

Hivez already has several sound motion foundations: theme-aware loader scenes pause when they leave view or the tab is hidden; the original bee artwork has short wave/fly/shy clips and honors reduced motion; feed cards, navigation, dialogs, and the comment sheet have local transitions; likes use a small state-linked scale response; and the landing page has reusable reveal, marquee, and parallax primitives. The main gap is consistency: durations and curves are repeated as literals, some motion is long or blur-heavy, and the landing primitives do not apply the system reduced-motion preference to their JavaScript-driven transforms.

The motion language therefore uses brief cause-and-effect feedback, restrained surfaces, small spatial distances, one-shot entrances, and no decorative movement in the signed-in workspace. It reuses installed Motion/Framer Motion dependencies and CSS rather than adding another animation package.

## Opportunity map

| Area | Useful motion | Guardrails / intentional omissions |
| --- | --- | --- |
| Landing | Short, one-time heading and section reveals; preserve the existing bee interaction | Remove blur from reveal motion; keep any marquee/parallax static under reduced motion; avoid adding new scroll choreography |
| Feed and posts | Small press feedback on like/comment/save/share; brief heart response; one-shot popover entrance | Don’t stagger every card or animate user media; preserve instant repeated actions |
| Issue reporting | State change on selected category, field focus, and step progression | Don’t animate validation into a success state; no submission celebration without confirmed submission |
| Comments and replies | Sheet entrance, contextual reply target, concise action feedback | Keep the list independently scrollable; don’t animate existing replies on each update |
| Volunteering groups | Join/leave press feedback and clear membership state changes | No celebration until the membership write succeeds |
| Civic preparation | Brief stage change and authority/consent feedback | No “submitted” motion or acknowledgement; Hivez prepares a draft only |
| Messaging | Animate only newly mounted message rows; quick conversation selection and send-button feedback | Keep message positions stable; no continuous motion in the thread; spinner stops on reduced motion |
| Navigation | Active-state color/indicator response; short mobile menu and update-panel transition | No route-wide zoom, scroll hijacking, or delayed navigation |
| Search, profiles, notifications | Quick tab/control feedback; subtle entrance for newly shown menus and notices | Don’t animate routine content on every render or shift layouts |
| Settings/account | Short switch, selection, and save feedback; retain current theme transition | No new persistent decorative motion; keep focus feedback visible |
| Loading / errors / empty states | Existing progress indicator and explicit text/status; short entry for newly presented state | Pause nonessential loader artwork when hidden/out of view; never communicate state through motion alone |

## Shared motion tokens

- **Instant**: 100 ms for icon/control response.
- **Quick**: 150 ms for hover, active, and small state changes.
- **Standard**: 220 ms for popovers and compact content transitions.
- **Surface**: 300 ms for sheets and larger panels.
- **Page**: 240 ms for a restrained route-content entrance.
- **Curves**: a standard ease-out curve for state changes, an emphasized ease-out for entrances, and an accelerating exit curve.
- **Distance**: 2–8 px for UI movement. Larger travel is reserved for a directly manipulated drawer.

The tokens are shared by CSS interactions and reusable Motion variants. Reduced-motion preferences remove spatial and continuous movement while retaining state, contrast, labels, and immediate feedback.

## Source references

- [Apple Human Interface Guidelines: Motion](https://developer.apple.com/design/human-interface-guidelines/motion) recommends purposeful, brief, precise motion, optionality, and allowing people to cancel or bypass it.
- [Motion for React: useReducedMotion](https://motion.dev/docs/react-use-reduced-motion) documents adapting JavaScript animations and autoplay/parallax to the system preference.
- [Material Design: Duration and easing](https://m1.material.io/motion/duration-easing.html) recommends short, consistent, distance-aware timing and asymmetric easing.
