# Releases

One page per release, `<version>.md`, made from [`_template.md`](_template.md) and written while the work is done, in the same branch as the change. It lists everything an environment needs to receive the release that a deploy doesn't do by itself: manual steps, configuration, data, order, and a smoke test.

A page lists every step a **new** environment needs, even when the existing ones already have it: production, or a rebuilt environment, gets the same release later.

Keep a page until its release has reached every environment, production included.
