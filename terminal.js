// Terminal UI Controller
(function () {
    const fs = new VirtualFS();
    const cmd = new CommandHandler(fs);
    const tutorial = new TutorialEngine(cmd);
    cmd.tutorialEngine = tutorial;

    const terminalEl = document.getElementById('terminal');
    const outputEl = document.getElementById('output');
    const promptEl = document.getElementById('prompt');
    const inputEl = document.getElementById('command-input');
    const bootScreen = document.getElementById('boot-screen');
    const terminalContainer = document.getElementById('terminal-container');
    const headerTitle = document.querySelector('.header-title');
    const helpBtn = document.getElementById('help-btn');
    const helpModal = document.getElementById('help-modal');
    const modalClose = document.querySelector('.modal-close');

    let historyIndex = -1;
    let tempInput = '';

    // Boot sequence
    const bootMessages = [
        '[    0.000000] Linux version 5.15.0-88-generic (buildd@lcy02-amd64-032)',
        '[    0.000000] Command line: BOOT_IMAGE=/vmlinuz-5.15.0-88-generic root=/dev/sda1',
        '[    0.004523] BIOS-provided physical RAM map:',
        '[    0.004525]  BIOS-e820: [mem 0x0000000000000000-0x000000000009fbff] usable',
        '[    0.012841] Initializing cgroup subsys cpuset',
        '[    0.023456] CPU: Intel(R) Core(TM) i7-10700K CPU @ 3.80GHz',
        '[    0.045678] Memory: 16384MB available',
        '[    0.089012] ACPI: Core revision 20210730',
        '[    0.123456] PCI: Using configuration type 1',
        '[    0.200100] systemd[1]: Detected architecture x86-64.',
        '[    0.300200] systemd[1]: Set hostname to <linux-lab>.',
        '[    0.456789] systemd[1]: Starting Network Manager...',
        '[    0.567890] systemd[1]: Started Network Manager.',
        '[    0.678901] systemd[1]: Starting OpenSSH server...',
        '[    0.789012] sshd[523]: Server listening on 0.0.0.0 port 22.',
        '[    0.890123] sshd[523]: Server listening on :: port 22.',
        '',
        'Ubuntu 22.04.3 LTS linux-lab tty1',
        '',
        'linux-lab login: student',
        'Password: ********',
        '',
        'Welcome to Ubuntu 22.04.3 LTS (GNU/Linux 5.15.0-88-generic x86_64)',
        '',
        ' * Documentation:  https://help.ubuntu.com',
        ' * Management:     https://landscape.canonical.com',
        ' * Support:        https://ubuntu.com/advantage',
        '',
        'Last login: Wed Apr 16 08:01:22 2026 from 192.168.1.100',
    ];

    function runBootSequence() {
        const bootTextEl = document.getElementById('boot-text');
        let i = 0;

        function addLine() {
            if (i < bootMessages.length) {
                bootTextEl.textContent += bootMessages[i] + '\n';
                bootTextEl.scrollTop = bootTextEl.scrollHeight;
                i++;
                const delay = i < 16 ? 40 + Math.random() * 30 : 80 + Math.random() * 60;
                setTimeout(addLine, delay);
            } else {
                setTimeout(() => {
                    bootScreen.style.display = 'none';
                    terminalContainer.style.display = 'flex';
                    initTerminal();
                }, 600);
            }
        }

        addLine();
    }

    function initTerminal() {
        updatePrompt();
        printWelcome();
        inputEl.focus();

        terminalEl.addEventListener('click', () => inputEl.focus());
        inputEl.addEventListener('keydown', handleKeyDown);

        helpBtn.addEventListener('click', () => { helpModal.style.display = 'flex'; });
        modalClose.addEventListener('click', () => { helpModal.style.display = 'none'; });
        helpModal.addEventListener('click', (e) => {
            if (e.target === helpModal) helpModal.style.display = 'none';
        });

        // Close modal on Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && helpModal.style.display === 'flex') {
                helpModal.style.display = 'none';
            }
        });
    }

    function printWelcome() {
        appendOutput([
            { text: 'Type "help" for available commands, "man <cmd>" for details.', class: 'output-success' },
            { text: 'Type "tutorial" to start the interactive learning mode!', class: 'output-success' },
            { text: '' }
        ]);
    }

    function updatePrompt() {
        const promptText = cmd.getPrompt();
        promptEl.textContent = promptText;

        let display = cmd.cwd;
        if (cmd.cwd === '/home/student') display = '~';
        else if (cmd.cwd.startsWith('/home/student/')) display = '~' + cmd.cwd.slice(13);
        headerTitle.textContent = `${cmd.user}@${cmd.hostname}: ${display}`;
    }

    function handleKeyDown(e) {
        switch (e.key) {
            case 'Enter':
                e.preventDefault();
                executeCommand();
                break;
            case 'ArrowUp':
                e.preventDefault();
                navigateHistory(-1);
                break;
            case 'ArrowDown':
                e.preventDefault();
                navigateHistory(1);
                break;
            case 'Tab':
                e.preventDefault();
                handleTabCompletion();
                break;
            case 'c':
                if (e.ctrlKey) {
                    e.preventDefault();
                    appendOutput([{ text: cmd.getPrompt() + inputEl.value + '^C', class: 'output-prompt' }]);
                    inputEl.value = '';
                    historyIndex = -1;
                }
                break;
            case 'l':
                if (e.ctrlKey) {
                    e.preventDefault();
                    outputEl.innerHTML = '';
                }
                break;
            case 'u':
                if (e.ctrlKey) {
                    e.preventDefault();
                    inputEl.value = '';
                }
                break;
        }
    }

    function executeCommand() {
        const input = inputEl.value;
        const promptText = cmd.getPrompt();

        appendOutput([{ text: promptText + input, class: 'output-prompt' }]);

        inputEl.value = '';
        historyIndex = -1;

        if (input.trim()) {
            // Check tutorial validation BEFORE executing
            const tutorialCallback = tutorial.checkInput(input);

            // Execute the actual command
            const results = cmd.execute(input);
            processResults(results);

            // Show tutorial feedback AFTER command output
            if (tutorialCallback) {
                const tutorialOutput = tutorialCallback();
                if (tutorialOutput) appendOutput(tutorialOutput);
            }
        }

        updatePrompt();
        scrollToBottom();
    }

    function processResults(results) {
        let clearScreen = false;
        let exitTerminal = false;
        const outputLines = [];

        for (const result of results) {
            if (result.__clear) { clearScreen = true; continue; }
            if (result.__exit) { exitTerminal = true; continue; }
            outputLines.push(result);
        }

        if (clearScreen) outputEl.innerHTML = '';
        if (outputLines.length > 0) appendOutput(outputLines);

        if (exitTerminal) {
            setTimeout(() => {
                inputEl.disabled = true;
                appendOutput([
                    { text: '', class: 'output-line' },
                    { text: '--- Session ended. Refresh the page to reconnect. ---', class: 'output-warning' }
                ]);
            }, 100);
        }
    }

    function appendOutput(lines) {
        for (const line of lines) {
            const div = document.createElement('div');
            const text = typeof line === 'string' ? line : line.text;
            const cls = typeof line === 'string' ? '' : (line.class || '');

            if (line.hasHighlight) {
                const parts = text.split(/\x1b\[highlight\](.*?)\x1b\[\/highlight\]/g);
                for (let i = 0; i < parts.length; i++) {
                    if (i % 2 === 0) {
                        div.appendChild(document.createTextNode(parts[i]));
                    } else {
                        const span = document.createElement('span');
                        span.className = 'output-highlight';
                        span.textContent = parts[i];
                        div.appendChild(span);
                    }
                }
            } else {
                div.textContent = text;
            }

            if (cls) div.className = cls;
            outputEl.appendChild(div);
        }
        scrollToBottom();
    }

    function scrollToBottom() {
        terminalEl.scrollTop = terminalEl.scrollHeight;
    }

    function navigateHistory(direction) {
        const history = cmd.history;
        if (history.length === 0) return;

        if (historyIndex === -1) tempInput = inputEl.value;

        if (direction === -1) {
            if (historyIndex < history.length - 1) {
                historyIndex++;
                inputEl.value = history[history.length - 1 - historyIndex];
            }
        } else {
            if (historyIndex > 0) {
                historyIndex--;
                inputEl.value = history[history.length - 1 - historyIndex];
            } else if (historyIndex === 0) {
                historyIndex = -1;
                inputEl.value = tempInput;
            }
        }
    }

    function handleTabCompletion() {
        const input = inputEl.value;
        const tokens = input.split(/\s+/);
        const lastToken = tokens[tokens.length - 1] || '';

        // Command completion
        if (tokens.length <= 1) {
            const commands = [
                'ls', 'cd', 'pwd', 'cat', 'echo', 'mkdir', 'rmdir', 'touch', 'rm',
                'cp', 'mv', 'ln', 'head', 'tail', 'wc', 'less', 'more', 'nl', 'tac', 'rev',
                'grep', 'find', 'cut', 'awk', 'sed', 'sort', 'uniq', 'tr', 'diff', 'tee', 'xargs',
                'chmod', 'chown', 'chgrp', 'stat', 'file', 'du', 'df', 'free',
                'whoami', 'hostname', 'uname', 'date', 'cal', 'uptime', 'w', 'last', 'id', 'groups',
                'ps', 'top', 'kill', 'killall', 'jobs', 'bg', 'fg',
                'ping', 'curl', 'wget', 'ip', 'ifconfig', 'netstat', 'ss', 'ssh', 'scp',
                'sudo', 'su', 'apt', 'systemctl', 'service', 'tar',
                'history', 'export', 'env', 'printenv', 'alias', 'unalias', 'source',
                'man', 'which', 'type', 'basename', 'dirname', 'realpath', 'readlink',
                'seq', 'expr', 'sleep', 'yes',
                'clear', 'exit', 'help', 'tutorial'
            ];
            const matches = commands.filter(c => c.startsWith(lastToken));
            if (matches.length === 1) {
                inputEl.value = matches[0] + ' ';
            } else if (matches.length > 1) {
                appendOutput([{ text: cmd.getPrompt() + input, class: 'output-prompt' }]);
                appendOutput([{ text: matches.join('  '), class: 'output-info' }]);
                // Common prefix
                let common = matches[0];
                for (const m of matches) { while (!m.startsWith(common)) common = common.slice(0, -1); }
                if (common.length > lastToken.length) inputEl.value = common;
            }
            return;
        }

        // Subcommand completion for specific commands
        if (tokens.length === 2) {
            const cmd1 = tokens[0];
            if (cmd1 === 'tutorial') {
                const subs = ['start', 'stop', 'hint', 'skip', 'list'];
                const matches = subs.filter(s => s.startsWith(lastToken));
                if (matches.length === 1) {
                    tokens[tokens.length - 1] = matches[0];
                    inputEl.value = tokens.join(' ') + ' ';
                    return;
                }
            }
            if (cmd1 === 'systemctl') {
                const subs = ['status', 'start', 'stop', 'restart', 'reload', 'enable', 'disable', 'list-units'];
                const matches = subs.filter(s => s.startsWith(lastToken));
                if (matches.length === 1) {
                    tokens[tokens.length - 1] = matches[0];
                    inputEl.value = tokens.join(' ') + ' ';
                    return;
                }
            }
            if (cmd1 === 'apt') {
                const subs = ['update', 'upgrade', 'install', 'remove', 'search', 'list'];
                const matches = subs.filter(s => s.startsWith(lastToken));
                if (matches.length === 1) {
                    tokens[tokens.length - 1] = matches[0];
                    inputEl.value = tokens.join(' ') + ' ';
                    return;
                }
            }
            if (cmd1 === 'man') {
                const manCmds = ['ls','cd','cat','grep','chmod','chown','find','sed','awk','cut','sudo','systemctl','tar','pipe','ip','ping','curl','apt','ln','stat','du','kill','diff','tee','xargs'];
                const matches = manCmds.filter(s => s.startsWith(lastToken));
                if (matches.length === 1) {
                    tokens[tokens.length - 1] = matches[0];
                    inputEl.value = tokens.join(' ');
                    return;
                }
            }
        }

        // File/directory completion
        const completions = cmd.getCompletions(lastToken, cmd.cwd);
        if (completions.length === 1) {
            tokens[tokens.length - 1] = completions[0];
            inputEl.value = tokens.join(' ');
        } else if (completions.length > 1) {
            appendOutput([{ text: cmd.getPrompt() + input, class: 'output-prompt' }]);
            appendOutput([{ text: completions.join('  '), class: 'output-info' }]);
            let common = completions[0];
            for (const c of completions) { while (!c.startsWith(common)) common = common.slice(0, -1); }
            if (common.length > lastToken.length) {
                tokens[tokens.length - 1] = common;
                inputEl.value = tokens.join(' ');
            }
        }
    }

    // Start
    runBootSequence();
})();
