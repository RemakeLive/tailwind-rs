import videoUrl from "../../assets/windrust-demo.mp4";

/** Responsive local demonstration clip with user-controlled playback. */
export function VideoDemo() {
  return (
    <figure className="video-demo">
      <video controls playsInline preload="metadata" src={videoUrl}>
        Your browser does not support this MP4 demonstration clip.
      </video>
      <figcaption>A three-second silent, locally generated card animation demonstrating that the gallery bundles its own media asset. Playback never starts automatically.</figcaption>
    </figure>
  );
}
