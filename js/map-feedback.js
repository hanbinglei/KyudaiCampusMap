// 只从校园公开目录生成可选地点，不读取地址栏、定位、搜索词或教师姓名。
const MapFeedback = (() => {
  function placeLabel(place, directory, language) {
    if (!place || place.buildingId || !place.building) return '';
    const building = directory[place.building];
    if (!building) return '';
    if (place.westRoom == null && place.source?.endsWith('/west34.html')) {
      return ['West 3 / West 4', place.code].filter(Boolean).join(' · ');
    }
    const name = building['name_' + language] || building.name_en || building.name_ja;
    if (!name) return '';
    return [name, place.code].filter(Boolean).join(' · ');
  }

  function draft(message, language, place) {
    const text = message.trim();
    if (!text) return null;
    const body = [place, text].filter(Boolean).join('\n\n');
    const subject = Array.from(text.split(/\r?\n/)[0]).slice(0, 64).join('');
    const url = new URL('https://github.com/hanbinglei/KyudaiCampusMap/issues/new');
    url.searchParams.set('title', '[' + language + '] ' + subject);
    url.searchParams.set('body', body);
    return {body, url:url.href};
  }

  function install(dialog, launcher, getPlace, getLanguage) {
    const find = selector => dialog.querySelector(selector);
    const input = find('textarea'), attach = find('input'), status = find('[role=status]');
    const copy = find('[data-feedback=copy]'), github = find('[data-feedback=github]');
    const manual = find('[data-manual]');
    let place = '', copyVersion = 0;
    const words = () => MapUI[getLanguage()].feedback;
    function refresh() {
      copyVersion++;
      find('.length').textContent = input.value.length + ' / ' + input.maxLength;
      copy.disabled = github.disabled = !input.value.trim();
      status.textContent = '';
      manual.value = '';
      manual.hidden = true;
    }
    function open() {
      const labels = words();
      for (const item of dialog.querySelectorAll('[data-feedback]')) {
        item.textContent = labels[item.dataset.feedback];
      }
      find('[data-close]').setAttribute('aria-label',labels.close);
      input.placeholder = labels.prompt;
      input.setAttribute('aria-label',labels.prompt);
      place = getPlace();
      attach.checked = false;
      attach.parentElement.hidden = !place;
      find('[data-place]').textContent = place;
      refresh();
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    function current() {
      return draft(input.value, getLanguage(), attach.checked ? place : '');
    }
    input.oninput = attach.onchange = refresh;
    find('[data-close]').onclick = () => dialog.close();
    dialog.onclose = refresh;
    github.onclick = () => {
      const data = current();
      if (data) window.open(data.url, '_blank', 'noopener,noreferrer');
    };
    copy.onclick = async () => {
      const data = current();
      if (!data) return;
      const version = ++copyVersion;
      try {
        await navigator.clipboard.writeText(data.body);
        if (version === copyVersion) status.textContent = words().copied;
      } catch (_) {
        if (version !== copyVersion) return;
        status.textContent = words().manual;
        manual.value = data.body;
        manual.hidden = false;
        manual.focus();
        manual.select();
      }
    };
    function localize() {
      launcher.title = words().label;
      launcher.setAttribute('aria-label',words().label);
    }
    launcher.onclick = open;
    localize();
    function routeButton() {
      const button = launcher.cloneNode(true);
      button.removeAttribute('id');
      button.classList.add('route-feedback');
      button.onclick = open;
      return button;
    }
    return {localize,routeButton,open};
  }
  return {placeLabel,draft,install};
})();
