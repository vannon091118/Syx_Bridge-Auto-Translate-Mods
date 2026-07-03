
    // ═══ Game Selector + Mod Manager ═══════════════════════════════════
    var _currentGame = 'songs_of_syx';
    var modsList = [];
    var _availableGames = [];

    // Load current game + available games from server on init
    document.addEventListener('DOMContentLoaded', function() {
        apiClient('/api/game').then(function(data) {
            if (!data) return;
            _currentGame = data.game || 'songs_of_syx';
            _availableGames = data.available || [];
            var dd = document.getElementById('game-selector-dropdown');
            if (dd && _availableGames.length > 0) {
                dd.innerHTML = '';
                _availableGames.forEach(function(g) {
                    var opt = document.createElement('option');
                    opt.value = g.id;
                    opt.textContent = (g.id === 'rimworld' ? '\u{1F30D} ' : '\u{1F3B5} ') + g.label;
                    dd.appendChild(opt);
                });
                dd.value = _currentGame;
            }
            var title = document.getElementById('game-selector-title');
            if (title) {
                var match = _availableGames.find(function(g) { return g.id === _currentGame; });
                if (match) title.textContent = match.label;
            }
        }).catch(function() {});
    });

    window.onGameChange = function(gameId) {
        if (gameId === _currentGame) return;
        apiClient('/api/game', { body: { game: gameId } }).then(function(data) {
            if (data && data.ok) {
                _currentGame = gameId;
                var title = document.getElementById('game-selector-title');
                if (title) {
                    var match = _availableGames.find(function(g) { return g.id === gameId; });
                    if (match) title.textContent = match.label;
                }
                var notice = document.getElementById('game-restart-notice');
                if (notice) notice.style.display = 'inline-block';
                refreshMods();
            }
        }).catch(function() {});
    };

    window.refreshMods = function() {
        apiClient('/api/mods').then(function(mods) {
            modsList = mods || [];
            renderMods();
        }).catch(function() {
            modsList = [];
            renderMods();
        });
    };












    function renderMods() {
        var tk = window.t || function(k) { return k; };
        var container = document.getElementById('mods-list');
        var countEl = document.getElementById('mods-count');
        if (!container) return;
        if (countEl) countEl.textContent = tk('modManager.modCount').replace('{count}', modsList.length);

        if (modsList.length === 0) {
            var gameLabel = _currentGame === 'rimworld' ? 'RimWorld' : 'Songs of Syx';
            container.innerHTML = '<div style="color:var(--muted);text-align:center;padding:40px 20px;">' +
                '<div style="font-size:2rem;margin-bottom:10px;">📦</div>' +
                '<div style="font-size:0.8rem;font-weight:600;">' + tk('modManager.noModsLoaded').replace('{game}', gameLabel) + '</div>' +
                '<div style="font-size:0.68rem;margin-top:4px;">' + tk('modManager.startSyncHint') + '</div>' +
                '</div>';
            return;
        }

        container.innerHTML = modsList.map(function(mod) {
            var name = mod.display_name || mod.mod_id || mod.folder_name || tk('modManager.unknownMod');
            var isEnabled = mod.enabled !== false;
            var loadOrder = mod.load_order || 0;
            var modId = mod.mod_id || mod.id || '';
            var version = mod.version || '';
            var statusColor = isEnabled ? 'var(--success)' : 'var(--muted)';
            var statusDot = isEnabled ? '●' : '○';

            return '<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;transition:border-color 0.2s ease;" ' +
                'onmouseover="this.style.borderColor=\'var(--border-hi)\'" onmouseout="this.style.borderColor=\'var(--border)\'">' +
                '<div style="flex:1;min-width:0;">' +
                    '<div style="display:flex;align-items:center;gap:6px;">' +
                        '<span style="color:' + statusColor + ';font-size:0.7rem;">' + statusDot + '</span>' +
                        '<span style="font-size:0.82rem;font-weight:600;color:var(--text-hi);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + name + '</span>' +
                    '</div>' +
                    '<div style="font-size:0.62rem;color:var(--muted);margin-top:3px;margin-left:16px;">' + modId + (version ? ' · v' + version : '') + '</div>' +
                '</div>' +
                '<div style="display:flex;align-items:center;gap:10px;flex-shrink:0;">' +
                    '<div style="display:flex;align-items:center;gap:4px;">' +
                        '<span style="font-size:0.58rem;color:var(--muted);font-weight:600;">' + tk('modManager.loadOrderLabel') + ':</span>' +
                        '<input type="number" value="' + loadOrder + '" min="0" max="100" ' +
                            'onchange="updateModLoadOrder(\'' + modId + '\', this.value)" ' +
                            'style="width:40px;padding:3px 6px;font-size:0.7rem;text-align:center;background:var(--surface-3);border:1px solid var(--border);border-radius:4px;color:var(--text);">' +
                    '</div>' +
                    '<label class="toggle-switch">' +
                        '<input type="checkbox" ' + (isEnabled ? 'checked' : '') + ' onchange="updateModEnabled(\'' + modId + '\', this.checked)">' +
                        '<span class="toggle-slider"></span>' +
                    '</label>' +
                '</div>' +
            '</div>';
        }).join('');
    }

    window.updateModEnabled = function(modId, enabled) {
        apiClient('/api/mods/enable', { body: { modId: modId, enabled: enabled } }).then(function(result) {
            if (result && result.success) refreshMods();
        }).catch(function() {});
    };

    window.updateModLoadOrder = function(modId, loadOrder) {
        apiClient('/api/mods/loadorder', { body: { modId: modId, loadOrder: parseInt(loadOrder) || 0 } }).then(function(result) {
            if (result && result.success) refreshMods();
        }).catch(function() {});
    };
    // Minigame helper functions
    function startGamePractice() {
        if (typeof MiniGame !== 'undefined') {
            MiniGame.startPractice();
        }
    }
    function toggleGameSound() {
        if (typeof MiniGame !== 'undefined') {
            var newState = !MiniGame.isSoundEnabled();
            MiniGame.setSoundEnabled(newState);
            var btn = document.getElementById('game-sound-btn');
            if (btn) {
                btn.textContent = newState ? '🔊' : '\uD83D\uDD07';
            }
        }
    }
    function submitGameScore() {
        if (typeof Leaderboard !== 'undefined') {
            Leaderboard.renderSubmitDialog();
        }
    }
    function playPreviewJingle() {
        if (typeof AudioEngine !== 'undefined') {
            AudioEngine.playJingle('game');
        }
    }

    // Tab switching — also highlight sidebar tab pills
    var _gameInited = false;
    function switchTab(tabId) {
        // Clear inline display overrides from previous tab switches during runs
        ['dashboard-view-container', 'db-browser-container', 'terminal-view-container', 'minigame-view-container'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) el.style.display = '';
        });
        document.body.setAttribute('data-active-tab', tabId);
        document.querySelectorAll('.tab-pill').forEach(function(btn) {
            btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
        });
        if (tabId === 'database') {
            var s = document.getElementById('db-search');
            if (s) setTimeout(function(){ s.focus(); }, 100);
        }
        // Auto-init minigame canvas when switching to game tab
        if (tabId === 'game' && typeof MiniGame !== 'undefined') {
            var canvas = document.getElementById('minigame-full-canvas');
            if (canvas) {
                MiniGame.resize();
                if (!window._gameInited) { MiniGame.init(canvas); window._gameInited = true; }
            }
        }
        var isRunning = (typeof liveStats !== 'undefined' && liveStats && liveStats.isRunning);
        // No forced inline display needed — CSS no longer hides dashboard during state-running.
        // Terminal is shown via body.state-running rule, data-active-tab handles everything else.
        void isRunning; // suppress lint
        try {
            if (window._resetHdrBtnCache) window._resetHdrBtnCache();
            if (typeof updateHdrSyncBtn === 'function') updateHdrSyncBtn();
        } catch(e) {}
        try {
            if (liveStats && !liveStats.isRunning) {
                localStorage.setItem('syxbridge-active-tab', tabId);
            }
        } catch (e) {}

        // Refresh mods when switching to mods tab
        if (tabId === 'mods') {
            refreshMods();
        }
    }

    document.addEventListener('DOMContentLoaded', function() {
        try {
            var saved = localStorage.getItem('syxbridge-active-tab');
            if (!saved) saved = 'dashboard';
            switchTab(saved);
        } catch (e) {
            switchTab('dashboard');
        }

        // Custom prompt character counter
        var customPromptEl = document.getElementById('cfg-custom-prompt');
        var charCountEl = document.getElementById('cfg-custom-prompt-count');
        if (customPromptEl && charCountEl) {
            customPromptEl.addEventListener('input', function() {
                charCountEl.textContent = this.value.length;
            });
        }
    });
