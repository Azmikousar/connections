// Shows a photo if there is one, otherwise the first letter
export default function Avatar({ url, name = '', big = false, square = false }) {
  return (
    <div className={`avatar ${big ? 'big' : ''} ${square ? 'sq' : ''}`}>
      {url ? <img src={url} alt="" /> : (name.trim().charAt(0) || '?').toUpperCase()}
    </div>
  );
}
