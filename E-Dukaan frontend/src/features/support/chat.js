// The chat bubble of Baatein. Calls made before its script has loaded wait in the list.
export const tellChat = (...call) => {
  window.Baatein ??= [];
  window.Baatein.push(call);
};

export const openChat = () => tellChat('open');

export const loadChat = ({ url, key }) => {
  if (document.querySelector('script[data-website]')) return;
  const script = document.createElement('script');
  script.src = `${url}/widget.js`;
  script.async = true;
  script.dataset.website = key;
  document.body.append(script);
};
