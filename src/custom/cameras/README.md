# Nanit and Ring cameras

The **Security** page in the menu. It shows the Nanit baby monitor and the Ring
doorbell, and plays live video after a tap, with sound, full screen and stop
buttons. Press **Set up** on each camera and sign in once as a parent.

To keep the page in the bar at the bottom, or to hide it, see Settings, Features.

This is for a look at the nursery or the front door. It is **not a replacement
for the Nanit app's alerts**: it can drop out, and it makes no noise when it does.

## Using it

- **Who can watch.** Signed-in family members, and screens a parent has allowed
  with **Always show here**. That is stricter than the rest of the dashboard,
  which anyone who can reach Prism can read. The button at the top of a camera has **Take
  the cameras off every screen**, which undoes it everywhere.
- **Signing in.** Nanit and Ring each send a code. The password is used once
  and not saved. The sign-in they return is saved, encrypted with
  `ENCRYPTION_KEY`, in the `custom.cameras.nanit` and `custom.cameras.ring`
  rows of `settings`. No database changes.
- **While it plays** the screensaver stays away. The doorbell stops by itself
  after five minutes, since it may run on a battery; the Nanit plays until
  someone stops it. Leaving the page stops both.
- **If the picture freezes** for 8 seconds it is covered with "No live picture"
  and Prism keeps trying, so an old picture is never taken for a live one.
- **On an iPhone** it plays too, a few seconds further behind.

## How it works

```
browser -> /api/cameras/<camera>/stream.mp4 (Prism: may this screen watch?)
        -> cameras container (go2rtc, no open ports) -> Nanit's or Ring's servers
```

The video comes through Nanit's and Ring's own servers, as it does in their
apps away from home, so it needs the internet. This uses the same
private ways in as their apps, and both can change things and break it. If that
happens, try a newer `alexxit/go2rtc` version in `docker-compose.yml` first
for Ring, and look at how
[ha-nanit](https://github.com/wealthystudent/ha-nanit) does it for Nanit.

- **Nanit.** The camera only sends video while it is asked to, over a WebSocket
  (`nanitControl.ts`). Prism asks when someone starts watching and tells it to
  stop a minute or so after the last viewer leaves, because the camera serves
  only a few viewers at a time. go2rtc reads the stream through ffmpeg: its own
  reader crashes on Nanit's (AlexxIT/go2rtc#2061).
- **Ring.** Prism signs in (`ringAuth.ts`) with a device id of its own, because
  go2rtc sends the same one from every home. go2rtc opens the stream. Ring gives
  a new token every time one is used and drops the old one, so Prism saves the
  new one each time.

| File | What |
| --- | --- |
| `SecurityView.tsx`, `CameraPanel.tsx`, `LiveVideo.tsx`, `CameraSetupDialog.tsx` | The page, one camera on it, the player, the sign-in box |
| `access.ts`, `src/app/api/cameras/screen/` | Who may watch |
| `server.ts`, `src/app/api/cameras/` | Signing in, and getting a camera to send |
| `nanitApi.ts`, `nanitControl.ts`, `nanitProto.ts` | Talking to Nanit |
| `ringAuth.ts` | Ring's sign-in |
| `videoService.ts` | Talking to go2rtc, and through it to Ring |
| `store.ts` | The saved sign-ins |

`CAMERAS_SERVICE_URL`, `NANIT_API_URL`, `NANIT_MEDIA_URL` and `RING_AUTH_URL` point Prism at
stand-ins for testing. Leave them unset on the Pi.

## When it does not work

- **"The video service is not running"**: run
  `bash ~/prism/custom/deploy/pi-update.sh`, then `docker ps` should list
  `prism-cameras`.
- **"No live picture" that never comes back**: `docker logs prism-app | grep cameras`
  says what the camera's service answered, with tokens hidden. For the Nanit,
  close it on other phones too: the camera turns extra viewers away.
- **"Ring is turning Prism away for now"**: Ring answered 406 or 429, which it
  also does to other unofficial tools (dgreif/ring#1717). Trying again can make
  it last longer, so Prism sends Ring nothing for an hour after one. Wait a day,
  then try once. If Ring never lets it in, the official way is a
  [private app](https://developer.amazon.com/docs/ring/developer-faq.html) in
  Ring's developer program. That needs an ID check and a Ring subscription, and
  its live video has no sound and ends after 30 to 60 seconds.
