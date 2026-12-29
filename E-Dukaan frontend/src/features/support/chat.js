// The chat bubble of Baatein. Calls made before its script has loaded wait in the list.
export const tellChat = (...call) => {
  window.Baatein ??= [];
  window.Baatein.push(call);
};

export const openChat = () => tellChat('open');

// Baatein can be asleep as well. Its script is then refused and is asked for again.
const PAUSES = [10, 20, 30, 60]; // Seconds

export const loadChat = ({ url, key }, attempt = 0) => {
  if (document.querySelector('script[data-website]')) return;
  const script = document.createElement('script');
  script.src = `${url}/widget.js`;
  script.async = true;
  script.dataset.website = key;
  script.addEventListener('error', () => {
    if (attempt === PAUSES.length) return;
    setTimeout(() => {
      script.remove();
      loadChat({ url, key }, attempt + 1);
    }, PAUSES[attempt] * 1000);
  });
  document.body.append(script);
};
