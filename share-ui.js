(function (root) {
  'use strict';
  const gallery = 'https://dot-studio-gallery.hatchable.site/';
  root.SharePanel = function ({ C, audio, getProject, showModal, esc, notify, download, allowed = () => true }) {
    const $ = id => document.getElementById(id);
    const { scopes, make } = root.StudioShare;
    let revision = 0;

    function shareDialog(selected) {
      if (!allowed()) return;
      revision++;
      const title = getProject().song.name;
      showModal('Share a creation', `
        <p>Make a share file, then upload it to the Dot Studio Gallery. You’ll be able to listen and review it there before publishing.</p>
        <label class="field">Title<input id="share-title" maxlength="64" value="${esc(title)}"></label>
        <label class="field">Share<select id="share-scope">${Object.entries(scopes).map(([key, label]) =>
          `<option value="${key}" ${key === selected ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        <label class="marker-control"><input type="checkbox" id="share-project"> Include an editable copy</label>
        <p class="subtle">Every share file includes up to 12 seconds of rendered audio. An editable copy includes the selected music and its sounds. Recorded takes and voice-kit sounds can be shared as rendered audio.</p>
        <p id="share-status" role="status"></p>`,
        `<a class="share-gallery-link" href="${gallery}?post=1" target="_blank" rel="noopener noreferrer">Open Gallery to post ↗</a>
        <button class="primary" data-share-action="save">Create share file</button>`);
    }

    document.addEventListener('click', async event => {
      const button = event.target.closest('[data-share-action="save"]');
      if (!button || button.disabled || !allowed()) return;
      const mine = ++revision;
      const status = $('share-status');
      button.disabled = true;
      status.textContent = 'Rendering the preview…';
      try {
        const value = await make(C, structuredClone(getProject()), {
          title: $('share-title').value, scope: $('share-scope').value, includeProject: $('share-project').checked
        }, audio.render.bind(audio));
        if (mine !== revision || !status.isConnected || !$('modal').open) return;
        download(JSON.stringify(value), 'application/json', 'dot-creation.json', value.title);
        status.textContent = 'Share file downloaded. Choose it in the Gallery to preview and publish.';
        notify('Share file sent to Downloads.');
      } catch (error) {
        if (mine === revision && status.isConnected) status.textContent = error.message;
      } finally {
        if (mine === revision && button.isConnected) button.disabled = false;
      }
    });

    function card() {
      if (!allowed()) return '';
      return `<article class="export-card featured"><h3>Share a creation</h3>
        <p>Post music to the public gallery or send a copy to someone. Hear what the community is making in the Top 10.</p>
        <div class="control-row"><button data-action="share-creation">Make share file</button>
        <a class="share-gallery-link" href="${gallery}" target="_blank" rel="noopener noreferrer">Gallery &amp; Top 10 ↗</a></div>
      </article>`;
    }
    function navigation() {
      return allowed() ? `<a class="share-gallery-link share-nav" href="${gallery}" target="_blank" rel="noopener noreferrer">Studio Gallery <span>Top 10</span></a>` : '';
    }
    return { shareDialog, card, navigation };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
