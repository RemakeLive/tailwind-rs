import qrCodeUrl from "../../assets/windrust-qr.svg";

const destination = "https://github.com/RemakeLive/windrust";

/** Static qrencode-generated fixture linking to the repository it encodes. */
export function QrCodeDemo() {
  return (
    <div className="qr-demo">
      <a className="qr-link" href={destination} target="_blank" rel="noreferrer" aria-label="Open the encoded WindRust GitHub repository">
        <img src={qrCodeUrl} width="185" height="185" alt="QR code for https://github.com/RemakeLive/windrust" />
      </a>
      <div>
        <h3>Repository QR fixture</h3>
        <p>This static SVG was generated locally with qrencode and encodes the same destination as its surrounding link. The gallery does not claim arbitrary QR generation.</p>
        <a href={destination} target="_blank" rel="noreferrer">{destination}</a>
      </div>
    </div>
  );
}
