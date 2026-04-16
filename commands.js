// Command implementations
class CommandHandler {
    constructor(fs) {
        this.fs = fs;
        this.cwd = '/home/student';
        this.user = 'student';
        this.hostname = 'linux-lab';
        this.history = [];
        this.env = {
            HOME: '/home/student',
            USER: 'student',
            SHELL: '/bin/bash',
            PATH: '/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
            TERM: 'xterm-256color',
            LANG: 'en_US.UTF-8',
            EDITOR: 'nano',
            HOSTNAME: 'linux-lab',
            PWD: '/home/student',
            LOGNAME: 'student',
            PS1: '\\u@\\h:\\w\\$ ',
            OLDPWD: '/home/student'
        };
        this.aliases = {
            'll': 'ls -la',
            'la': 'ls -a',
            '..': 'cd ..'
        };
        this.startTime = Date.now();
        this.sudoMode = false;

        // Tutorial system
        this.tutorialEngine = null; // set by terminal.js
    }

    getPrompt() {
        let display = this.cwd;
        if (this.cwd === '/home/student') display = '~';
        else if (this.cwd.startsWith('/home/student/')) display = '~' + this.cwd.slice(13);
        return `${this.user}@${this.hostname}:${display}$ `;
    }

    execute(input) {
        const trimmed = input.trim();
        if (!trimmed) return [];
        this.history.push(trimmed);

        // Handle semicolons (multiple commands)
        if (trimmed.includes(';') && !trimmed.includes("'") && !trimmed.includes('"')) {
            const cmds = trimmed.split(';').map(c => c.trim()).filter(Boolean);
            let allResults = [];
            for (const c of cmds) {
                allResults = allResults.concat(this._executeSingle(c));
            }
            return allResults;
        }

        return this._executeSingle(trimmed);
    }

    _executeSingle(trimmed) {
        // Handle pipes
        if (trimmed.includes('|')) {
            return this._handlePipe(trimmed);
        }
        // Handle output redirection
        if (trimmed.includes('>>') || trimmed.includes('>')) {
            return this._handleRedirect(trimmed);
        }
        return this._executeOne(trimmed);
    }

    _handlePipe(input) {
        const cmds = input.split('|').map(c => c.trim());
        let lastOutput = [];

        for (const cmd of cmds) {
            if (lastOutput.length > 0) {
                lastOutput = this._executeOne(cmd, lastOutput.map(l =>
                    typeof l === 'string' ? l : l.text
                ).join('\n'));
            } else {
                lastOutput = this._executeOne(cmd);
            }
        }
        return lastOutput;
    }

    _handleRedirect(input) {
        const isAppend = input.includes('>>');
        const parts = isAppend ? input.split('>>') : input.split('>');
        const cmd = parts[0].trim();
        const filePath = parts[1].trim();
        const resolvedPath = this.fs.resolvePath(filePath, this.cwd);

        const output = this._executeOne(cmd);
        const content = output.map(l => typeof l === 'string' ? l : l.text).join('\n') + '\n';

        if (isAppend) {
            this.fs.appendFile(resolvedPath, content);
        } else {
            this.fs.writeFile(resolvedPath, content);
        }
        return [];
    }

    _executeOne(input, stdin) {
        let trimmed = input.trim();

        // Handle sudo
        if (trimmed.startsWith('sudo ')) {
            this.sudoMode = true;
            trimmed = trimmed.slice(5).trim();
            if (trimmed === '-i' || trimmed === 'su' || trimmed === 'su -') {
                this.sudoMode = false;
                return [{ text: '[sudo] password for student: ****', class: 'output-muted' },
                        { text: 'root@linux-lab:~# (simulated root shell — type "exit" to return)', class: 'output-warning' }];
            }
        }

        // Resolve aliases
        const firstWord = trimmed.split(/\s+/)[0];
        if (this.aliases[firstWord]) {
            trimmed = this.aliases[firstWord] + trimmed.slice(firstWord.length);
        }

        // Handle environment variable expansion
        trimmed = trimmed.replace(/\$(\w+)/g, (_, name) => this.env[name] || '');

        const tokens = this._tokenize(trimmed);
        if (tokens.length === 0) return [];

        const cmd = tokens[0];
        const args = tokens.slice(1);

        if (cmd === 'export') return this.cmd_export(args);
        if (cmd === 'alias') return this.cmd_alias(args);

        const handler = this['cmd_' + cmd];
        if (handler) {
            const result = handler.call(this, args, stdin);
            this.sudoMode = false;
            return result;
        }

        this.sudoMode = false;
        return [{ text: `${cmd}: command not found`, class: 'output-error' }];
    }

    _tokenize(input) {
        const tokens = [];
        let current = '';
        let inSingle = false;
        let inDouble = false;

        for (let i = 0; i < input.length; i++) {
            const ch = input[i];
            if (ch === "'" && !inDouble) {
                inSingle = !inSingle;
            } else if (ch === '"' && !inSingle) {
                inDouble = !inDouble;
            } else if (ch === ' ' && !inSingle && !inDouble) {
                if (current) { tokens.push(current); current = ''; }
            } else {
                current += ch;
            }
        }
        if (current) tokens.push(current);
        return tokens;
    }

    _formatDate(d) {
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const date = d || new Date();
        return `${months[date.getMonth()]} ${String(date.getDate()).padStart(2)} ${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
    }

    _formatSize(size) {
        if (size < 1024) return size + 'B';
        if (size < 1024 * 1024) return (size / 1024).toFixed(1) + 'K';
        return (size / (1024 * 1024)).toFixed(1) + 'M';
    }

    // ==================== FILE COMMANDS ====================

    cmd_ls(args) {
        let showAll = false, showLong = false, human = false;
        let targetPath = null;

        for (const arg of args) {
            if (arg.startsWith('-')) {
                if (arg.includes('a')) showAll = true;
                if (arg.includes('l')) showLong = true;
                if (arg.includes('h')) human = true;
            } else {
                targetPath = arg;
            }
        }

        const path = this.fs.resolvePath(targetPath, this.cwd);
        const items = this.fs.listDir(path);
        if (items === null) {
            const node = this.fs.getNode(path);
            if (node && node.type === 'file') {
                if (showLong) {
                    const sz = human ? this._formatSize(node.size) : String(node.size);
                    return [{ text: `${node.permissions} ${node.links||1} ${node.owner} ${node.group} ${sz.padStart(6)} ${this._formatDate(node.modified)} ${node.name}`, class: 'output-file' }];
                }
                return [{ text: node.name, class: 'output-file' }];
            }
            return [{ text: `ls: cannot access '${targetPath || path}': No such file or directory`, class: 'output-error' }];
        }

        let entries = items;
        if (!showAll) entries = entries.filter(e => !e.name.startsWith('.'));
        entries.sort((a, b) => a.name.localeCompare(b.name));

        if (showLong) {
            const lines = [];
            if (showAll) {
                lines.push({ text: `drwxr-xr-x 2 student student   4096 ${this._formatDate()} .`, class: 'output-dir' });
                lines.push({ text: `drwxr-xr-x 2 student student   4096 ${this._formatDate()} ..`, class: 'output-dir' });
            }
            for (const entry of entries) {
                const size = entry.type === 'dir' ? '4096' : String(entry.size || 0);
                const sz = human ? this._formatSize(parseInt(size)) : size;
                const cls = entry.type === 'dir' ? 'output-dir' : (entry.permissions && entry.permissions.includes('x') && entry.type === 'file' ? 'output-exec' : 'output-file');
                lines.push({
                    text: `${entry.permissions} ${entry.links||1} ${entry.owner} ${entry.group} ${sz.padStart(6)} ${this._formatDate(entry.modified)} ${entry.name}`,
                    class: cls
                });
            }
            return lines;
        }

        if (entries.length === 0) return [];
        return entries.map(e => ({
            text: e.name + (e.type === 'dir' ? '/' : ''),
            class: e.type === 'dir' ? 'output-dir' : (e.permissions && e.permissions.includes('x') && e.type === 'file' ? 'output-exec' : 'output-file')
        }));
    }

    cmd_cd(args) {
        const target = args[0] || '~';
        let path;
        if (target === '-') {
            path = this.env.OLDPWD || this.cwd;
        } else {
            path = this.fs.resolvePath(target, this.cwd);
        }
        const node = this.fs.getNode(path);
        if (!node) return [{ text: `cd: ${target}: No such file or directory`, class: 'output-error' }];
        if (node.type !== 'dir') return [{ text: `cd: ${target}: Not a directory`, class: 'output-error' }];
        this.env.OLDPWD = this.cwd;
        this.cwd = path;
        this.env.PWD = path;
        return [];
    }

    cmd_pwd() { return [{ text: this.cwd }]; }

    cmd_cat(args, stdin) {
        if (args.length === 0) {
            if (stdin) return [{ text: stdin }];
            return [{ text: 'cat: missing operand', class: 'output-error' }];
        }
        let showNumbers = false;
        const files = [];
        for (const arg of args) {
            if (arg === '-n') showNumbers = true;
            else files.push(arg);
        }

        const lines = [];
        for (const arg of files) {
            const path = this.fs.resolvePath(arg, this.cwd);
            const content = this.fs.readFile(path);
            if (content === null) {
                const node = this.fs.getNode(path);
                if (node && node.type === 'dir') lines.push({ text: `cat: ${arg}: Is a directory`, class: 'output-error' });
                else lines.push({ text: `cat: ${arg}: No such file or directory`, class: 'output-error' });
            } else {
                content.split('\n').forEach((l, i) => {
                    lines.push({ text: showNumbers ? `     ${i+1}\t${l}` : l });
                });
            }
        }
        return lines;
    }

    cmd_echo(args) {
        let noNewline = false;
        let start = 0;
        if (args[0] === '-n') { noNewline = true; start = 1; }
        const text = args.slice(start).join(' ');
        return [{ text: text }];
    }

    cmd_mkdir(args) {
        let recursive = false;
        const paths = [];
        for (const arg of args) {
            if (arg === '-p') recursive = true;
            else paths.push(arg);
        }
        if (paths.length === 0) return [{ text: 'mkdir: missing operand', class: 'output-error' }];

        const lines = [];
        for (const p of paths) {
            const resolved = this.fs.resolvePath(p, this.cwd);
            if (recursive) {
                this.fs._mkdirp(resolved);
            } else {
                const result = this.fs.mkdir(resolved);
                if (result === 'no-parent') lines.push({ text: `mkdir: cannot create directory '${p}': No such file or directory`, class: 'output-error' });
                else if (result === 'exists') lines.push({ text: `mkdir: cannot create directory '${p}': File exists`, class: 'output-error' });
            }
        }
        return lines;
    }

    cmd_rmdir(args) {
        const lines = [];
        for (const arg of args) {
            const path = this.fs.resolvePath(arg, this.cwd);
            const node = this.fs.getNode(path);
            if (!node) lines.push({ text: `rmdir: failed to remove '${arg}': No such file or directory`, class: 'output-error' });
            else if (node.type !== 'dir') lines.push({ text: `rmdir: failed to remove '${arg}': Not a directory`, class: 'output-error' });
            else {
                const result = this.fs.remove(path, false);
                if (result === 'not-empty') lines.push({ text: `rmdir: failed to remove '${arg}': Directory not empty`, class: 'output-error' });
            }
        }
        return lines;
    }

    cmd_touch(args) {
        if (args.length === 0) return [{ text: 'touch: missing file operand', class: 'output-error' }];
        for (const arg of args) {
            const path = this.fs.resolvePath(arg, this.cwd);
            const existing = this.fs.getNode(path);
            if (!existing) this.fs.writeFile(path, '');
            else existing.modified = new Date();
        }
        return [];
    }

    cmd_rm(args) {
        let recursive = false, force = false;
        const paths = [];
        for (const arg of args) {
            if (arg.startsWith('-')) {
                if (arg.includes('r') || arg.includes('R')) recursive = true;
                if (arg.includes('f')) force = true;
            } else paths.push(arg);
        }
        if (paths.length === 0) return [{ text: 'rm: missing operand', class: 'output-error' }];

        const lines = [];
        for (const p of paths) {
            const path = this.fs.resolvePath(p, this.cwd);
            const node = this.fs.getNode(path);
            if (!node) { if (!force) lines.push({ text: `rm: cannot remove '${p}': No such file or directory`, class: 'output-error' }); continue; }
            if (node.type === 'dir' && !recursive) { lines.push({ text: `rm: cannot remove '${p}': Is a directory`, class: 'output-error' }); continue; }
            this.fs.remove(path, recursive);
        }
        return lines;
    }

    cmd_cp(args) {
        let recursive = false;
        const paths = [];
        for (const arg of args) {
            if (arg === '-r' || arg === '-R' || arg === '-a') recursive = true;
            else paths.push(arg);
        }
        if (paths.length < 2) return [{ text: 'cp: missing file operand', class: 'output-error' }];
        const src = this.fs.resolvePath(paths[0], this.cwd);
        const dest = this.fs.resolvePath(paths[1], this.cwd);
        const srcNode = this.fs.getNode(src);
        if (!srcNode) return [{ text: `cp: cannot stat '${paths[0]}': No such file or directory`, class: 'output-error' }];
        if (srcNode.type === 'dir' && !recursive) return [{ text: `cp: -r not specified; omitting directory '${paths[0]}'`, class: 'output-error' }];
        this.fs.copy(src, dest);
        return [];
    }

    cmd_mv(args) {
        if (args.length < 2) return [{ text: 'mv: missing file operand', class: 'output-error' }];
        const src = this.fs.resolvePath(args[0], this.cwd);
        const dest = this.fs.resolvePath(args[1], this.cwd);
        const result = this.fs.move(src, dest);
        if (result === 'not-found') return [{ text: `mv: cannot stat '${args[0]}': No such file or directory`, class: 'output-error' }];
        return [];
    }

    cmd_ln(args) {
        let symbolic = false;
        const paths = [];
        for (const arg of args) {
            if (arg === '-s') symbolic = true;
            else paths.push(arg);
        }
        if (paths.length < 2) return [{ text: 'ln: missing file operand', class: 'output-error' }];
        const target = this.fs.resolvePath(paths[0], this.cwd);
        const linkPath = this.fs.resolvePath(paths[1], this.cwd);
        const targetNode = this.fs.getNode(target);
        if (!targetNode) return [{ text: `ln: failed to access '${paths[0]}': No such file or directory`, class: 'output-error' }];
        // Simulate: just copy for now with link indicator
        this.fs.copy(target, linkPath);
        const linkNode = this.fs.getNode(linkPath);
        if (linkNode) {
            if (symbolic) {
                linkNode.permissions = 'l' + linkNode.permissions.slice(1);
                linkNode.symlink = target;
            } else {
                targetNode.links = (targetNode.links || 1) + 1;
                linkNode.links = targetNode.links;
            }
        }
        return [];
    }

    // ==================== FILE VIEWING ====================

    cmd_head(args, stdin) {
        let n = 10, file = null;
        for (let i = 0; i < args.length; i++) {
            if (args[i] === '-n' && args[i + 1]) { n = parseInt(args[i + 1]); i++; }
            else if (!args[i].startsWith('-')) file = args[i];
        }
        let content;
        if (stdin) content = stdin;
        else if (file) {
            const path = this.fs.resolvePath(file, this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `head: cannot open '${file}': No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'head: missing operand', class: 'output-error' }];

        return content.split('\n').slice(0, n).map(l => ({ text: l }));
    }

    cmd_tail(args, stdin) {
        let n = 10, file = null;
        for (let i = 0; i < args.length; i++) {
            if (args[i] === '-n' && args[i + 1]) { n = parseInt(args[i + 1]); i++; }
            else if (!args[i].startsWith('-')) file = args[i];
        }
        let content;
        if (stdin) content = stdin;
        else if (file) {
            const path = this.fs.resolvePath(file, this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `tail: cannot open '${file}': No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'tail: missing operand', class: 'output-error' }];

        return content.split('\n').slice(-n).map(l => ({ text: l }));
    }

    cmd_wc(args, stdin) {
        let showLines = false, showWords = false, showChars = false;
        let file = null;
        for (const arg of args) {
            if (arg === '-l') showLines = true;
            else if (arg === '-w') showWords = true;
            else if (arg === '-c' || arg === '-m') showChars = true;
            else file = arg;
        }

        let content;
        if (stdin) content = stdin;
        else if (file) {
            const path = this.fs.resolvePath(file, this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `wc: ${file}: No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'wc: missing operand', class: 'output-error' }];

        const lines = content.split('\n').length;
        const words = content.split(/\s+/).filter(Boolean).length;
        const chars = content.length;

        if (!showLines && !showWords && !showChars) {
            return [{ text: `  ${lines}  ${words} ${chars}${file ? ' ' + file : ''}` }];
        }
        let out = '';
        if (showLines) out += `  ${lines}`;
        if (showWords) out += `  ${words}`;
        if (showChars) out += ` ${chars}`;
        return [{ text: out + (file ? ' ' + file : '') }];
    }

    cmd_less(args) {
        if (args.length === 0) return [{ text: 'less: missing filename', class: 'output-error' }];
        return this.cmd_cat(args);
    }

    cmd_more(args) {
        return this.cmd_less(args);
    }

    cmd_nl(args, stdin) {
        let content;
        if (stdin) content = stdin;
        else if (args.length > 0) {
            const path = this.fs.resolvePath(args[0], this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `nl: ${args[0]}: No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'nl: missing operand', class: 'output-error' }];

        return content.split('\n').map((l, i) => ({
            text: l.trim() ? `     ${i+1}\t${l}` : ''
        }));
    }

    cmd_tac(args) {
        if (args.length === 0) return [{ text: 'tac: missing operand', class: 'output-error' }];
        const path = this.fs.resolvePath(args[0], this.cwd);
        const content = this.fs.readFile(path);
        if (content === null) return [{ text: `tac: ${args[0]}: No such file or directory`, class: 'output-error' }];
        return content.split('\n').reverse().map(l => ({ text: l }));
    }

    cmd_rev(args, stdin) {
        let content;
        if (stdin) content = stdin;
        else if (args.length > 0) {
            const path = this.fs.resolvePath(args[0], this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `rev: ${args[0]}: No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'rev: missing operand', class: 'output-error' }];

        return content.split('\n').map(l => ({ text: l.split('').reverse().join('') }));
    }

    // ==================== SEARCH & FILTER ====================

    cmd_grep(args, stdin) {
        if (args.length === 0) return [{ text: 'grep: missing pattern', class: 'output-error' }];
        let caseInsensitive = false, showLineNumbers = false, invertMatch = false, countOnly = false;
        let pattern = null, files = [];

        for (const arg of args) {
            if (arg === '-i') caseInsensitive = true;
            else if (arg === '-n') showLineNumbers = true;
            else if (arg === '-v') invertMatch = true;
            else if (arg === '-c') countOnly = true;
            else if (arg === '-in' || arg === '-ni') { caseInsensitive = true; showLineNumbers = true; }
            else if (!pattern) pattern = arg;
            else files.push(arg);
        }

        const processContent = (content, fileName) => {
            const flags = caseInsensitive ? 'gi' : 'g';
            let regex;
            try { regex = new RegExp(pattern, flags); }
            catch { regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags); }

            const lines = content.split('\n');
            const results = [];
            let count = 0;

            lines.forEach((line, i) => {
                const match = regex.test(line);
                regex.lastIndex = 0;
                if (invertMatch ? !match : match) {
                    count++;
                    if (!countOnly) {
                        const prefix = (files.length > 1 ? fileName + ':' : '') + (showLineNumbers ? `${i + 1}:` : '');
                        const highlighted = line.replace(new RegExp(pattern, caseInsensitive ? 'gi' : 'g'), m => `\x1b[highlight]${m}\x1b[/highlight]`);
                        results.push({ text: prefix + highlighted, class: 'output-line', hasHighlight: true });
                    }
                }
            });

            if (countOnly) {
                const prefix = files.length > 1 ? fileName + ':' : '';
                results.push({ text: `${prefix}${count}` });
            }
            return results;
        };

        if (stdin) return processContent(stdin, '');

        if (files.length === 0) return [{ text: 'grep: missing file operand', class: 'output-error' }];

        let allResults = [];
        for (const file of files) {
            const path = this.fs.resolvePath(file, this.cwd);
            const content = this.fs.readFile(path);
            if (content === null) {
                allResults.push({ text: `grep: ${file}: No such file or directory`, class: 'output-error' });
            } else {
                allResults = allResults.concat(processContent(content, file));
            }
        }
        return allResults;
    }

    cmd_find(args) {
        let startPath = '.';
        let namePattern = null, typeFilter = null;

        for (let i = 0; i < args.length; i++) {
            if (args[i] === '-name' && args[i + 1]) { namePattern = args[i + 1]; i++; }
            else if (args[i] === '-type' && args[i + 1]) { typeFilter = args[i + 1]; i++; }
            else if (!args[i].startsWith('-')) startPath = args[i];
        }

        const resolved = this.fs.resolvePath(startPath, this.cwd);
        const results = this.fs.findFiles(resolved, namePattern || '*');
        let filtered = results;

        if (typeFilter) {
            filtered = results.filter(r => {
                const node = this.fs.getNode(r);
                if (!node) return false;
                if (typeFilter === 'f') return node.type === 'file';
                if (typeFilter === 'd') return node.type === 'dir';
                return true;
            });
        }

        return filtered.map(r => ({ text: r }));
    }

    cmd_cut(args, stdin) {
        let delimiter = '\t', fields = null;
        let file = null;

        for (let i = 0; i < args.length; i++) {
            if (args[i] === '-d' && args[i + 1]) { delimiter = args[i + 1]; i++; }
            else if (args[i].startsWith('-d')) { delimiter = args[i].slice(2); }
            else if (args[i] === '-f' && args[i + 1]) { fields = args[i + 1]; i++; }
            else if (args[i].startsWith('-f')) { fields = args[i].slice(2); }
            else file = args[i];
        }

        let content;
        if (stdin) content = stdin;
        else if (file) {
            const path = this.fs.resolvePath(file, this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `cut: ${file}: No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'cut: missing operand', class: 'output-error' }];

        if (!fields) return [{ text: 'cut: you must specify a list of fields', class: 'output-error' }];

        // Parse field specs like "1,3" or "2-4" or "1"
        const fieldNums = [];
        for (const spec of fields.split(',')) {
            if (spec.includes('-')) {
                const [start, end] = spec.split('-').map(Number);
                for (let i = start; i <= end; i++) fieldNums.push(i);
            } else {
                fieldNums.push(parseInt(spec));
            }
        }

        return content.split('\n').map(line => {
            const parts = line.split(delimiter);
            const selected = fieldNums.map(f => parts[f - 1] || '').join(delimiter);
            return { text: selected };
        });
    }

    cmd_awk(args, stdin) {
        // Simple awk simulation: supports print with $N fields
        if (args.length === 0) return [{ text: 'awk: missing program', class: 'output-error' }];

        let separator = /\s+/;
        let program = null, file = null;

        for (let i = 0; i < args.length; i++) {
            if (args[i] === '-F' && args[i + 1]) { separator = new RegExp(args[i + 1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); i++; }
            else if (args[i].startsWith('-F')) { const s = args[i].slice(2); separator = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
            else if (!program) program = args[i];
            else file = args[i];
        }

        let content;
        if (stdin) content = stdin;
        else if (file) {
            const path = this.fs.resolvePath(file, this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `awk: ${file}: No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'awk: missing input', class: 'output-error' }];

        // Very simple: extract {print $N} pattern
        const printMatch = program.match(/\{?\s*print\s+(.*?)\s*\}?$/);
        if (!printMatch) return [{ text: `awk: unsupported program (try: '{print $1}')`, class: 'output-warning' }];

        const printExpr = printMatch[1];

        return content.split('\n').filter(l => l.trim()).map(line => {
            const fields = line.split(separator);
            let output = printExpr;
            // Replace $0, $1, $2, etc. and $NF
            output = output.replace(/\$NF/g, fields[fields.length - 1] || '');
            output = output.replace(/\$0/g, line);
            output = output.replace(/\$(\d+)/g, (_, n) => fields[parseInt(n) - 1] || '');
            // Handle comma-separated print (output with space)
            if (output.includes(',')) {
                output = output.split(',').map(s => s.trim()).join(' ');
            }
            return { text: output };
        });
    }

    cmd_sed(args, stdin) {
        if (args.length === 0) return [{ text: 'sed: missing script', class: 'output-error' }];

        let inPlace = false;
        let script = null, file = null;

        for (const arg of args) {
            if (arg === '-i') inPlace = true;
            else if (!script) script = arg;
            else file = arg;
        }

        let content;
        if (stdin) content = stdin;
        else if (file) {
            const path = this.fs.resolvePath(file, this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `sed: ${file}: No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'sed: missing input', class: 'output-error' }];

        // Parse s/pattern/replacement/flags
        const sedMatch = script.match(/^s(.)(.+?)\1(.*?)\1([gi]*)$/);
        if (sedMatch) {
            const [, , pattern, replacement, flags] = sedMatch;
            const regex = new RegExp(pattern, flags.includes('g') ? 'g' + (flags.includes('i') ? 'i' : '') : (flags.includes('i') ? 'i' : ''));
            const result = content.split('\n').map(l => l.replace(regex, replacement)).join('\n');

            if (inPlace && file) {
                const path = this.fs.resolvePath(file, this.cwd);
                this.fs.writeFile(path, result);
                return [];
            }
            return result.split('\n').map(l => ({ text: l }));
        }

        // Parse /pattern/d (delete lines matching)
        const delMatch = script.match(/^\/(.*?)\/d$/);
        if (delMatch) {
            const regex = new RegExp(delMatch[1]);
            const result = content.split('\n').filter(l => !regex.test(l)).join('\n');
            if (inPlace && file) {
                const path = this.fs.resolvePath(file, this.cwd);
                this.fs.writeFile(path, result);
                return [];
            }
            return result.split('\n').map(l => ({ text: l }));
        }

        return [{ text: `sed: unsupported expression (try: 's/old/new/g')`, class: 'output-warning' }];
    }

    cmd_sort(args, stdin) {
        let reverse = false, numeric = false, unique = false;
        let file = null;
        for (const arg of args) {
            if (arg === '-r') reverse = true;
            else if (arg === '-n') numeric = true;
            else if (arg === '-u') unique = true;
            else if (arg === '-rn' || arg === '-nr') { reverse = true; numeric = true; }
            else file = arg;
        }

        let content;
        if (stdin) content = stdin;
        else if (file) {
            const path = this.fs.resolvePath(file, this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `sort: cannot read '${file}': No such file or directory`, class: 'output-error' }];
        } else return [{ text: 'sort: missing operand', class: 'output-error' }];

        let lines = content.split('\n');
        if (numeric) lines.sort((a, b) => parseFloat(a) - parseFloat(b));
        else lines.sort();
        if (reverse) lines.reverse();
        if (unique) lines = lines.filter((l, i) => i === 0 || l !== lines[i - 1]);
        return lines.map(l => ({ text: l }));
    }

    cmd_uniq(args, stdin) {
        let countMode = false;
        let file = null;
        for (const arg of args) {
            if (arg === '-c') countMode = true;
            else file = arg;
        }

        let content;
        if (stdin) content = stdin;
        else if (file) {
            const path = this.fs.resolvePath(file, this.cwd);
            content = this.fs.readFile(path);
            if (content === null) return [{ text: `uniq: cannot read '${file}'`, class: 'output-error' }];
        } else return [{ text: 'uniq: missing operand', class: 'output-error' }];

        const lines = content.split('\n');
        const results = [];
        let count = 1;
        for (let i = 0; i < lines.length; i++) {
            if (i + 1 < lines.length && lines[i] === lines[i + 1]) {
                count++;
            } else {
                results.push({ text: countMode ? `      ${count} ${lines[i]}` : lines[i] });
                count = 1;
            }
        }
        return results;
    }

    cmd_tr(args, stdin) {
        if (args.length < 2 || !stdin) return [{ text: 'tr: usage: echo "text" | tr SET1 SET2', class: 'output-error' }];
        let deleteMode = args[0] === '-d';
        if (deleteMode) {
            const set = args[1];
            let result = stdin;
            for (const ch of set) result = result.split(ch).join('');
            return [{ text: result }];
        }

        const set1 = args[0], set2 = args[1];
        let result = stdin;
        if (set1 === '[:lower:]' && set2 === '[:upper:]') result = stdin.toUpperCase();
        else if (set1 === '[:upper:]' && set2 === '[:lower:]') result = stdin.toLowerCase();
        else {
            for (let i = 0; i < set1.length && i < set2.length; i++) {
                result = result.split(set1[i]).join(set2[i]);
            }
        }
        return [{ text: result }];
    }

    cmd_tee(args, stdin) {
        if (!stdin) return [{ text: 'tee: no input (use with pipe)', class: 'output-error' }];
        let append = false;
        const files = [];
        for (const arg of args) {
            if (arg === '-a') append = true;
            else files.push(arg);
        }
        for (const file of files) {
            const path = this.fs.resolvePath(file, this.cwd);
            if (append) this.fs.appendFile(path, stdin + '\n');
            else this.fs.writeFile(path, stdin + '\n');
        }
        return stdin.split('\n').map(l => ({ text: l }));
    }

    cmd_xargs(args, stdin) {
        if (!stdin || args.length === 0) return [{ text: 'xargs: usage: cmd | xargs command', class: 'output-error' }];
        const command = args.join(' ');
        const items = stdin.split('\n').filter(l => l.trim());
        let results = [];
        for (const item of items) {
            results = results.concat(this._executeOne(command + ' ' + item));
        }
        return results;
    }

    cmd_diff(args) {
        if (args.length < 2) return [{ text: 'diff: missing operand', class: 'output-error' }];
        const path1 = this.fs.resolvePath(args[0], this.cwd);
        const path2 = this.fs.resolvePath(args[1], this.cwd);
        const content1 = this.fs.readFile(path1);
        const content2 = this.fs.readFile(path2);
        if (content1 === null) return [{ text: `diff: ${args[0]}: No such file or directory`, class: 'output-error' }];
        if (content2 === null) return [{ text: `diff: ${args[1]}: No such file or directory`, class: 'output-error' }];

        const lines1 = content1.split('\n');
        const lines2 = content2.split('\n');
        const results = [];

        if (content1 === content2) return [];

        results.push({ text: `--- ${args[0]}`, class: 'output-error' });
        results.push({ text: `+++ ${args[1]}`, class: 'output-success' });

        const maxLen = Math.max(lines1.length, lines2.length);
        for (let i = 0; i < maxLen; i++) {
            if (i >= lines1.length) {
                results.push({ text: `+ ${lines2[i]}`, class: 'output-success' });
            } else if (i >= lines2.length) {
                results.push({ text: `- ${lines1[i]}`, class: 'output-error' });
            } else if (lines1[i] !== lines2[i]) {
                results.push({ text: `- ${lines1[i]}`, class: 'output-error' });
                results.push({ text: `+ ${lines2[i]}`, class: 'output-success' });
            }
        }
        return results;
    }

    // ==================== PERMISSIONS & OWNERSHIP ====================

    cmd_chmod(args) {
        let recursive = false;
        const filtered = [];
        for (const arg of args) {
            if (arg === '-R') recursive = true;
            else filtered.push(arg);
        }
        if (filtered.length < 2) return [{ text: 'chmod: missing operand', class: 'output-error' }];
        const mode = filtered[0];
        const file = filtered[1];
        const path = this.fs.resolvePath(file, this.cwd);
        const node = this.fs.getNode(path);
        if (!node) return [{ text: `chmod: cannot access '${file}': No such file or directory`, class: 'output-error' }];

        const applyMode = (n, m) => {
            if (/^[0-7]{3}$/.test(m)) {
                const perms = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx'];
                const prefix = n.type === 'dir' ? 'd' : '-';
                n.permissions = prefix + perms[parseInt(m[0])] + perms[parseInt(m[1])] + perms[parseInt(m[2])];
            } else if (/^[ugoa]*[+\-=][rwx]+$/.test(m)) {
                // Symbolic mode: u+x, g-w, o+r, a+x, +x
                let perm = n.permissions.split('');
                const who = m.match(/^([ugoa]*)/)[1] || 'a';
                const op = m.match(/([+\-=])/)[1];
                const what = m.match(/[+\-=]([rwx]+)/)[1];
                const positions = { u: [1,2,3], g: [4,5,6], o: [7,8,9], a: [1,2,3,4,5,6,7,8,9] };
                const charMap = { r: [0], w: [1], x: [2] };
                const targets = who === '' || who === 'a' ? 'a' : who;
                for (const w of targets) {
                    const pos = positions[w];
                    if (!pos) continue;
                    for (const ch of what) {
                        const offsets = charMap[ch];
                        for (const off of offsets) {
                            for (let g = 0; g < pos.length; g += 3) {
                                const idx = pos[g] + off;
                                if (idx < perm.length) {
                                    if (op === '+') perm[idx] = ch;
                                    else if (op === '-') perm[idx] = '-';
                                }
                            }
                        }
                    }
                }
                n.permissions = perm.join('');
            }
        };

        applyMode(node, mode);

        if (recursive && node.type === 'dir') {
            const walk = (dir, dirPath) => {
                for (const [name, child] of Object.entries(dir.children)) {
                    applyMode(child, mode);
                    if (child.type === 'dir') walk(child, dirPath + '/' + name);
                }
            };
            walk(node, path);
        }
        return [];
    }

    cmd_chown(args) {
        let recursive = false;
        const filtered = [];
        for (const arg of args) {
            if (arg === '-R') recursive = true;
            else filtered.push(arg);
        }
        if (filtered.length < 2) return [{ text: 'chown: missing operand', class: 'output-error' }];

        if (!this.sudoMode) {
            return [{ text: 'chown: changing ownership: Operation not permitted (use sudo)', class: 'output-error' }];
        }

        const ownerSpec = filtered[0];
        const file = filtered[1];
        const path = this.fs.resolvePath(file, this.cwd);
        const node = this.fs.getNode(path);
        if (!node) return [{ text: `chown: cannot access '${file}': No such file or directory`, class: 'output-error' }];

        let newOwner, newGroup;
        if (ownerSpec.includes(':')) {
            [newOwner, newGroup] = ownerSpec.split(':');
        } else {
            newOwner = ownerSpec;
        }

        const applyOwner = (n) => {
            if (newOwner) n.owner = newOwner;
            if (newGroup) n.group = newGroup;
        };

        applyOwner(node);

        if (recursive && node.type === 'dir') {
            const walk = (dir) => {
                for (const child of Object.values(dir.children)) {
                    applyOwner(child);
                    if (child.type === 'dir') walk(child);
                }
            };
            walk(node);
        }
        return [];
    }

    cmd_chgrp(args) {
        if (args.length < 2) return [{ text: 'chgrp: missing operand', class: 'output-error' }];
        if (!this.sudoMode) return [{ text: 'chgrp: changing group: Operation not permitted (use sudo)', class: 'output-error' }];
        const group = args[0], file = args[1];
        const path = this.fs.resolvePath(file, this.cwd);
        const node = this.fs.getNode(path);
        if (!node) return [{ text: `chgrp: cannot access '${file}': No such file or directory`, class: 'output-error' }];
        node.group = group;
        return [];
    }

    cmd_stat(args) {
        if (args.length === 0) return [{ text: 'stat: missing operand', class: 'output-error' }];
        const file = args[0];
        const path = this.fs.resolvePath(file, this.cwd);
        const node = this.fs.getNode(path);
        if (!node) return [{ text: `stat: cannot stat '${file}': No such file or directory`, class: 'output-error' }];

        const size = node.type === 'dir' ? 4096 : (node.size || 0);
        const modified = node.modified ? new Date(node.modified).toString() : new Date().toString();
        return [
            { text: `  File: ${node.name}` },
            { text: `  Size: ${size}\t\tBlocks: ${Math.ceil(size/512)*8}\t${node.type === 'dir' ? 'directory' : 'regular file'}` },
            { text: `Access: (${node.permissions})\tUid: ( ${node.owner === 'root' ? '0' : '1000'}/${node.owner})\tGid: ( ${node.group === 'root' ? '0' : '1000'}/${node.group})` },
            { text: `Modify: ${modified}` },
            { text: `Change: ${modified}` },
            { text: ` Birth: -` }
        ];
    }

    cmd_file(args) {
        if (args.length === 0) return [{ text: 'file: missing operand', class: 'output-error' }];
        const file = args[0];
        const path = this.fs.resolvePath(file, this.cwd);
        const node = this.fs.getNode(path);
        if (!node) return [{ text: `${file}: cannot open: No such file or directory`, class: 'output-error' }];

        if (node.type === 'dir') return [{ text: `${file}: directory` }];
        const name = node.name;
        if (name.endsWith('.sh')) return [{ text: `${file}: Bourne-Again shell script, ASCII text executable` }];
        if (name.endsWith('.py')) return [{ text: `${file}: Python script, ASCII text executable` }];
        if (name.endsWith('.js')) return [{ text: `${file}: JavaScript source, ASCII text` }];
        if (name.endsWith('.html')) return [{ text: `${file}: HTML document, ASCII text` }];
        if (name.endsWith('.csv')) return [{ text: `${file}: CSV text` }];
        if (name.endsWith('.json')) return [{ text: `${file}: JSON data` }];
        if (name.endsWith('.log')) return [{ text: `${file}: ASCII text` }];
        if (name.endsWith('.tar.gz') || name.endsWith('.tgz')) return [{ text: `${file}: gzip compressed data` }];
        return [{ text: `${file}: ASCII text` }];
    }

    // ==================== DISK & DIRECTORY SIZE ====================

    cmd_du(args) {
        let human = false, summary = false;
        let targetPath = null;
        for (const arg of args) {
            if (arg === '-h') human = true;
            else if (arg === '-s') summary = true;
            else if (arg === '-sh' || arg === '-hs') { human = true; summary = true; }
            else targetPath = arg;
        }

        const path = this.fs.resolvePath(targetPath || '.', this.cwd);
        const node = this.fs.getNode(path);
        if (!node) return [{ text: `du: cannot access '${targetPath || '.'}': No such file or directory`, class: 'output-error' }];

        if (summary) {
            const size = this.fs.getDirSize(path);
            const display = human ? this._formatSize(size) : String(size);
            return [{ text: `${display}\t${targetPath || '.'}` }];
        }

        const results = [];
        const walk = (n, p) => {
            if (n.type === 'dir') {
                let dirSize = 0;
                for (const [name, child] of Object.entries(n.children)) {
                    const childPath = p === '/' ? '/' + name : p + '/' + name;
                    if (child.type === 'dir') walk(child, childPath);
                    dirSize += child.type === 'file' ? (child.size || 0) : this.fs.getDirSize(childPath);
                }
                const display = human ? this._formatSize(dirSize) : String(dirSize);
                results.push({ text: `${display}\t${p}` });
            }
        };
        walk(node, targetPath || '.');
        return results;
    }

    cmd_df(args) {
        const human = args.includes('-h');
        const lines = [];
        if (human) {
            lines.push({ text: 'Filesystem      Size  Used Avail Use% Mounted on', class: 'output-header' });
            lines.push({ text: '/dev/sda1        50G   12G   36G  25% /' });
            lines.push({ text: 'tmpfs           7.8G     0  7.8G   0% /dev/shm' });
            lines.push({ text: '/dev/sda2       200G   45G  145G  24% /home' });
        } else {
            lines.push({ text: 'Filesystem     1K-blocks     Used Available Use% Mounted on', class: 'output-header' });
            lines.push({ text: '/dev/sda1       52428800 12582912  37748736  25% /' });
            lines.push({ text: 'tmpfs            8176640        0   8176640   0% /dev/shm' });
            lines.push({ text: '/dev/sda2      209715200 47185920 152043520  24% /home' });
        }
        return lines;
    }

    cmd_free(args) {
        const human = args.includes('-h');
        const lines = [];
        if (human) {
            lines.push({ text: '               total        used        free      shared  buff/cache   available', class: 'output-header' });
            lines.push({ text: 'Mem:           15Gi       3.1Gi       7.9Gi       256Mi       4.6Gi        11Gi' });
            lines.push({ text: 'Swap:         4.0Gi          0B       4.0Gi' });
        } else {
            lines.push({ text: '               total        used        free      shared  buff/cache   available', class: 'output-header' });
            lines.push({ text: 'Mem:        16384000     3276800     8234512      262144     4872688    12456780' });
            lines.push({ text: 'Swap:        4194304           0     4194304' });
        }
        return lines;
    }

    // ==================== SYSTEM INFO ====================

    cmd_whoami() { return [{ text: this.user }]; }
    cmd_hostname() { return [{ text: this.hostname }]; }
    cmd_id() { return [{ text: 'uid=1000(student) gid=1000(student) groups=1000(student),27(sudo),1002(developers)' }]; }
    cmd_groups() { return [{ text: 'student sudo developers' }]; }

    cmd_uname(args) {
        if (args.includes('-a')) return [{ text: 'Linux linux-lab 5.15.0-88-generic #98-Ubuntu SMP Mon Oct 2 15:18:56 UTC 2023 x86_64 GNU/Linux' }];
        if (args.includes('-r')) return [{ text: '5.15.0-88-generic' }];
        if (args.includes('-m')) return [{ text: 'x86_64' }];
        if (args.includes('-n')) return [{ text: 'linux-lab' }];
        return [{ text: 'Linux' }];
    }

    cmd_date(args) {
        if (args.length > 0 && args[0].startsWith('+')) {
            const fmt = args[0].slice(1);
            const d = new Date();
            return [{ text: fmt
                .replace(/%Y/g, d.getFullYear())
                .replace(/%m/g, String(d.getMonth()+1).padStart(2,'0'))
                .replace(/%d/g, String(d.getDate()).padStart(2,'0'))
                .replace(/%H/g, String(d.getHours()).padStart(2,'0'))
                .replace(/%M/g, String(d.getMinutes()).padStart(2,'0'))
                .replace(/%S/g, String(d.getSeconds()).padStart(2,'0'))
            }];
        }
        return [{ text: new Date().toString() }];
    }

    cmd_cal() {
        const d = new Date();
        const month = d.getMonth();
        const year = d.getFullYear();
        const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
        const header = `     ${months[month]} ${year}`;
        const lines = [
            { text: header, class: 'output-header' },
            { text: 'Su Mo Tu We Th Fr Sa', class: 'output-info' }
        ];

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        let row = '   '.repeat(firstDay);
        for (let day = 1; day <= daysInMonth; day++) {
            const dayStr = String(day).padStart(2);
            row += (day === d.getDate() ? dayStr : dayStr) + ' ';
            if ((firstDay + day) % 7 === 0) {
                lines.push({ text: row.trimEnd() });
                row = '';
            }
        }
        if (row.trim()) lines.push({ text: row.trimEnd() });
        return lines;
    }

    cmd_uptime() {
        const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
        const hours = Math.floor(elapsed / 3600);
        const mins = Math.floor((elapsed % 3600) / 60);
        return [{ text: ` ${new Date().toLocaleTimeString()} up ${hours}:${String(mins).padStart(2, '0')},  1 user,  load average: 0.15, 0.10, 0.05` }];
    }

    cmd_w() {
        return [
            { text: `${new Date().toLocaleTimeString()} up 1 day,  1 user,  load average: 0.15, 0.10, 0.05`, class: 'output-header' },
            { text: 'USER     TTY      FROM             LOGIN@   IDLE   JCPU   PCPU WHAT', class: 'output-header' },
            { text: 'student  pts/0    192.168.1.100    08:01    0.00s  0.04s  0.00s w' }
        ];
    }

    cmd_last() {
        return [
            { text: 'student  pts/0    192.168.1.100    Wed Apr 16 08:01   still logged in' },
            { text: 'student  pts/0    192.168.1.100    Tue Apr 15 09:30 - 17:45  (08:15)' },
            { text: 'student  pts/0    192.168.1.100    Mon Apr 14 10:00 - 18:00  (08:00)' },
            { text: '' },
            { text: 'wtmp begins Mon Apr 14 10:00:00 2026' }
        ];
    }

    // ==================== PROCESS MANAGEMENT ====================

    cmd_ps(args) {
        const lines = [];
        if (args.includes('aux') || args.includes('-ef')) {
            lines.push({ text: 'USER       PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND', class: 'output-header' });
            lines.push({ text: 'root         1  0.0  0.1 169396 13280 ?        Ss   08:00   0:01 /sbin/init' });
            lines.push({ text: 'root       312  0.0  0.0  10612  3456 ?        Ss   08:00   0:00 /usr/sbin/cron' });
            lines.push({ text: 'root       412  0.0  0.1  47800  8544 ?        Ss   08:00   0:00 /usr/sbin/sshd -D' });
            lines.push({ text: 'www-data   550  0.1  0.2  55000 12288 ?        S    08:00   0:05 nginx: worker process' });
            lines.push({ text: 'root       551  0.0  0.1  54000  8192 ?        Ss   08:00   0:00 nginx: master process' });
            lines.push({ text: 'student   1024  0.0  0.0  21484  5120 pts/0    Ss   08:01   0:00 -bash' });
            lines.push({ text: 'student   1200  0.5  1.5 512000 24576 ?        Sl   08:02   0:12 node /home/student/projects/webapp/app.js' });
            lines.push({ text: 'student   1337  0.0  0.0  37368  3072 pts/0    R+   now     0:00 ps aux' });
        } else {
            lines.push({ text: '  PID TTY          TIME CMD', class: 'output-header' });
            lines.push({ text: ' 1024 pts/0    00:00:00 bash' });
            lines.push({ text: ' 1337 pts/0    00:00:00 ps' });
        }
        return lines;
    }

    cmd_top() {
        const lines = [];
        lines.push({ text: `top - ${new Date().toLocaleTimeString()} up 1 day,  1 user,  load average: 0.15, 0.10, 0.05`, class: 'output-header' });
        lines.push({ text: 'Tasks:   8 total,   1 running,   7 sleeping,   0 stopped,   0 zombie' });
        lines.push({ text: '%Cpu(s):  2.3 us,  1.0 sy,  0.0 ni, 96.5 id,  0.2 wa,  0.0 hi,  0.0 si' });
        lines.push({ text: 'MiB Mem :  16000.0 total,   8042.5 free,   3215.8 used,   4741.7 buff/cache' });
        lines.push({ text: 'MiB Swap:   4096.0 total,   4096.0 free,      0.0 used.  12174.5 avail Mem' });
        lines.push({ text: '' });
        lines.push({ text: '  PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND', class: 'output-header' });
        lines.push({ text: ' 1200 student   20   0  512000  24576  12288 S   0.5   1.5   0:12.34 node' });
        lines.push({ text: '  550 www-data  20   0   55000  12288   8192 S   0.1   0.2   0:05.67 nginx' });
        lines.push({ text: '    1 root      20   0  169396  13280   8960 S   0.0   0.1   0:01.23 systemd' });
        lines.push({ text: '  412 root      20   0   47800   8544   7168 S   0.0   0.1   0:00.45 sshd' });
        lines.push({ text: ' 1024 student   20   0   21484   5120   3584 S   0.0   0.0   0:00.12 bash' });
        lines.push({ text: '' });
        lines.push({ text: '(Snapshot view - this is a simulation)', class: 'output-muted' });
        return lines;
    }

    cmd_kill(args) {
        if (args.length === 0) return [{ text: 'kill: usage: kill [-signal] pid', class: 'output-error' }];
        let signal = 'TERM';
        let pid = null;
        for (const arg of args) {
            if (arg === '-9' || arg === '-KILL') signal = 'KILL';
            else if (arg === '-15' || arg === '-TERM') signal = 'TERM';
            else if (arg === '-HUP' || arg === '-1') signal = 'HUP';
            else pid = arg;
        }
        if (!pid) return [{ text: 'kill: missing pid', class: 'output-error' }];
        return [{ text: `[simulated] Sent SIG${signal} to process ${pid}`, class: 'output-success' }];
    }

    cmd_killall(args) {
        if (args.length === 0) return [{ text: 'killall: missing process name', class: 'output-error' }];
        return [{ text: `[simulated] Sent SIGTERM to all '${args[0]}' processes`, class: 'output-success' }];
    }

    cmd_jobs() {
        return [{ text: '[1]+  Running    node app.js &' }];
    }

    cmd_bg() { return [{ text: '[1]+ node app.js &' }]; }
    cmd_fg() { return [{ text: 'node app.js (now in foreground - press Ctrl+C to stop)', class: 'output-muted' }]; }

    // ==================== NETWORKING ====================

    cmd_ping(args) {
        if (args.length === 0) return [{ text: 'ping: missing host operand', class: 'output-error' }];
        const host = args[args.length - 1];
        let count = 4;
        for (let i = 0; i < args.length; i++) {
            if (args[i] === '-c' && args[i+1]) { count = parseInt(args[i+1]); i++; }
        }
        const lines = [{ text: `PING ${host} (93.184.216.34) 56(84) bytes of data.`, class: 'output-info' }];
        for (let i = 0; i < Math.min(count, 4); i++) {
            const time = (10 + Math.random() * 20).toFixed(1);
            lines.push({ text: `64 bytes from ${host} (93.184.216.34): icmp_seq=${i+1} ttl=56 time=${time} ms` });
        }
        const avgTime = (15 + Math.random() * 5).toFixed(1);
        lines.push({ text: `\n--- ${host} ping statistics ---` });
        lines.push({ text: `${count} packets transmitted, ${count} received, 0% packet loss` });
        lines.push({ text: `rtt min/avg/max = 10.2/${avgTime}/28.7 ms` });
        return lines;
    }

    cmd_curl(args) {
        if (args.length === 0) return [{ text: 'curl: missing URL', class: 'output-error' }];
        const url = args[args.length - 1];
        if (url.includes('localhost') || url.includes('127.0.0.1')) {
            return [
                { text: '<!DOCTYPE html>' },
                { text: '<html><head><title>Welcome</title></head>' },
                { text: '<body><h1>Welcome to Linux Lab Web Server</h1></body>' },
                { text: '</html>' }
            ];
        }
        return [
            { text: `[simulated] Fetching ${url}...`, class: 'output-info' },
            { text: '<html><body><h1>Example Page</h1><p>This is simulated content.</p></body></html>' }
        ];
    }

    cmd_wget(args) {
        if (args.length === 0) return [{ text: 'wget: missing URL', class: 'output-error' }];
        const url = args[args.length - 1];
        const filename = url.split('/').pop() || 'index.html';
        this.fs.writeFile(this.fs.resolvePath(filename, this.cwd), `[simulated download from ${url}]`);
        return [
            { text: `--2026-04-16 08:30:00--  ${url}`, class: 'output-info' },
            { text: 'Resolving host... 93.184.216.34' },
            { text: 'Connecting... connected.' },
            { text: `HTTP request sent, awaiting response... 200 OK` },
            { text: `Saving to: '${filename}'`, class: 'output-success' },
            { text: '' },
            { text: `'${filename}' saved`, class: 'output-success' }
        ];
    }

    cmd_ip(args) {
        if (args.length === 0 || args[0] === 'addr' || args[0] === 'a') {
            return [
                { text: '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN', class: 'output-info' },
                { text: '    inet 127.0.0.1/8 scope host lo' },
                { text: '    inet6 ::1/128 scope host' },
                { text: '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP', class: 'output-info' },
                { text: '    inet 192.168.1.100/24 brd 192.168.1.255 scope global eth0' },
                { text: '    inet6 fe80::1/64 scope link' }
            ];
        }
        if (args[0] === 'route' || args[0] === 'r') {
            return [
                { text: 'default via 192.168.1.1 dev eth0 proto dhcp' },
                { text: '192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.100' }
            ];
        }
        return [{ text: `ip: unknown subcommand '${args[0]}'`, class: 'output-error' }];
    }

    cmd_ifconfig() {
        return [
            { text: 'eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500', class: 'output-info' },
            { text: '        inet 192.168.1.100  netmask 255.255.255.0  broadcast 192.168.1.255' },
            { text: '        inet6 fe80::1  prefixlen 64  scopeid 0x20<link>' },
            { text: '        ether 02:42:ac:11:00:02  txqueuelen 0  (Ethernet)' },
            { text: '        RX packets 15432  bytes 12345678 (12.3 MB)' },
            { text: '        TX packets 10234  bytes 8765432 (8.7 MB)' },
            { text: '' },
            { text: 'lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536', class: 'output-info' },
            { text: '        inet 127.0.0.1  netmask 255.0.0.0' },
            { text: '        loop  txqueuelen 1000  (Local Loopback)' }
        ];
    }

    cmd_netstat(args) {
        const lines = [];
        if (args.includes('-tulnp') || args.includes('-tlnp')) {
            lines.push({ text: 'Proto Recv-Q Send-Q Local Address     Foreign Address   State       PID/Program', class: 'output-header' });
            lines.push({ text: 'tcp        0      0 0.0.0.0:22        0.0.0.0:*         LISTEN      412/sshd' });
            lines.push({ text: 'tcp        0      0 0.0.0.0:80        0.0.0.0:*         LISTEN      551/nginx' });
            lines.push({ text: 'tcp        0      0 0.0.0.0:3000      0.0.0.0:*         LISTEN      1200/node' });
            lines.push({ text: 'tcp        0      0 0.0.0.0:8080      0.0.0.0:*         LISTEN      1200/node' });
        } else {
            lines.push({ text: 'Active Internet connections', class: 'output-header' });
            lines.push({ text: 'Proto Recv-Q Send-Q Local Address     Foreign Address   State' });
            lines.push({ text: 'tcp        0      0 192.168.1.100:22  192.168.1.50:5432 ESTABLISHED' });
        }
        return lines;
    }

    cmd_ss(args) {
        return this.cmd_netstat(args);
    }

    cmd_ssh(args) {
        if (args.length === 0) return [{ text: 'usage: ssh user@hostname', class: 'output-error' }];
        return [{ text: `[simulated] Connecting to ${args[args.length-1]}...`, class: 'output-info' },
                { text: 'Connection established. (This is a simulation — you\'re still in the local terminal)', class: 'output-warning' }];
    }

    cmd_scp(args) {
        if (args.length < 2) return [{ text: 'usage: scp source destination', class: 'output-error' }];
        return [{ text: `[simulated] Copying ${args[0]} to ${args[1]}...`, class: 'output-info' },
                { text: `${args[0]}    100%  1024KB  10.0MB/s   00:00`, class: 'output-success' }];
    }

    // ==================== SERVICES & SYSTEM ADMIN ====================

    cmd_sudo(args) {
        // Already handled in _executeOne, but just in case
        if (args.length === 0) return [{ text: 'usage: sudo command', class: 'output-error' }];
        this.sudoMode = true;
        const result = this._executeOne(args.join(' '));
        this.sudoMode = false;
        return result;
    }

    cmd_su(args) {
        return [{ text: '[simulated] Switching user requires password (simulation only)', class: 'output-warning' },
                { text: 'Use "sudo" to run commands as root instead.', class: 'output-info' }];
    }

    cmd_systemctl(args) {
        if (args.length === 0) return [{ text: 'systemctl: missing command', class: 'output-error' }];
        const action = args[0];
        const service = args[1] || '';

        const services = {
            'sshd': { active: 'active (running)', enabled: 'enabled', pid: 412 },
            'ssh': { active: 'active (running)', enabled: 'enabled', pid: 412 },
            'nginx': { active: 'active (running)', enabled: 'enabled', pid: 551 },
            'cron': { active: 'active (running)', enabled: 'enabled', pid: 312 },
            'mysql': { active: 'inactive (dead)', enabled: 'disabled', pid: null },
            'docker': { active: 'inactive (dead)', enabled: 'disabled', pid: null },
            'postgresql': { active: 'inactive (dead)', enabled: 'disabled', pid: null }
        };

        if (action === 'status') {
            if (!service) return [{ text: 'systemctl: missing service name', class: 'output-error' }];
            const svc = services[service.replace('.service', '')];
            if (!svc) return [{ text: `Unit ${service}.service could not be found.`, class: 'output-error' }];
            const isActive = svc.active.includes('running');
            return [
                { text: `● ${service}.service - ${service} service`, class: isActive ? 'output-success' : 'output-error' },
                { text: `     Loaded: loaded (/lib/systemd/system/${service}.service; ${svc.enabled})` },
                { text: `     Active: ${svc.active}`, class: isActive ? 'output-success' : 'output-muted' },
                { text: svc.pid ? `   Main PID: ${svc.pid}` : '   Main PID: -' },
            ];
        }
        if (action === 'start' || action === 'stop' || action === 'restart' || action === 'reload') {
            if (!this.sudoMode) return [{ text: `Failed to ${action} ${service}: Permission denied (use sudo)`, class: 'output-error' }];
            return [{ text: `[simulated] ${action}ed ${service}.service`, class: 'output-success' }];
        }
        if (action === 'enable' || action === 'disable') {
            if (!this.sudoMode) return [{ text: `Failed to ${action} ${service}: Permission denied (use sudo)`, class: 'output-error' }];
            return [{ text: `[simulated] ${action}d ${service}.service`, class: 'output-success' }];
        }
        if (action === 'list-units' || action === 'list') {
            return [
                { text: 'UNIT                 LOAD      ACTIVE   SUB       DESCRIPTION', class: 'output-header' },
                { text: 'cron.service         loaded    active   running   Regular background program processing' },
                { text: 'nginx.service        loaded    active   running   A high performance web server' },
                { text: 'sshd.service         loaded    active   running   OpenBSD Secure Shell server' },
                { text: 'mysql.service        loaded    inactive dead      MySQL Community Server' },
            ];
        }
        return [{ text: `Unknown operation '${action}'`, class: 'output-error' }];
    }

    cmd_service(args) {
        if (args.length < 2) return [{ text: 'Usage: service <name> {start|stop|status|restart}', class: 'output-error' }];
        return this.cmd_systemctl([args[1], args[0]]);
    }

    cmd_apt(args) {
        if (args.length === 0) return [{ text: 'apt: missing command (try: install, update, upgrade, remove, list, search)', class: 'output-error' }];
        if (!this.sudoMode && (args[0] === 'install' || args[0] === 'update' || args[0] === 'upgrade' || args[0] === 'remove')) {
            return [{ text: 'E: Could not open lock file - open (13: Permission denied)', class: 'output-error' },
                    { text: 'E: Are you root? Try: sudo apt ' + args.join(' '), class: 'output-error' }];
        }
        if (args[0] === 'update') {
            return [
                { text: 'Hit:1 http://archive.ubuntu.com/ubuntu jammy InRelease' },
                { text: 'Hit:2 http://archive.ubuntu.com/ubuntu jammy-updates InRelease' },
                { text: 'Hit:3 http://security.ubuntu.com/ubuntu jammy-security InRelease' },
                { text: 'Reading package lists... Done', class: 'output-success' },
                { text: 'All packages are up to date.', class: 'output-success' }
            ];
        }
        if (args[0] === 'install') {
            const pkg = args[1] || 'package';
            return [
                { text: `Reading package lists... Done` },
                { text: `Building dependency tree... Done` },
                { text: `The following NEW packages will be installed:` },
                { text: `  ${pkg}`, class: 'output-success' },
                { text: `0 upgraded, 1 newly installed, 0 to remove.` },
                { text: `[simulated] Setting up ${pkg}...`, class: 'output-info' },
                { text: `[simulated] ${pkg} installed successfully!`, class: 'output-success' }
            ];
        }
        if (args[0] === 'remove') {
            return [{ text: `[simulated] Removing ${args[1] || 'package'}...`, class: 'output-info' },
                    { text: 'Done.', class: 'output-success' }];
        }
        if (args[0] === 'search') {
            const term = args[1] || '';
            return [
                { text: `Sorting... Done`, class: 'output-muted' },
                { text: `${term || 'package'}/jammy 1.0.0-1 amd64` },
                { text: `  A useful package for ${term || 'things'}` }
            ];
        }
        if (args[0] === 'list' && args[1] === '--installed') {
            return [
                { text: 'bash/jammy,now 5.1-6ubuntu1 amd64 [installed]' },
                { text: 'coreutils/jammy,now 8.32-4.1ubuntu1 amd64 [installed]' },
                { text: 'curl/jammy,now 7.81.0-1ubuntu1.14 amd64 [installed]' },
                { text: 'git/jammy,now 1:2.34.1-1ubuntu1.10 amd64 [installed]' },
                { text: 'nginx/jammy,now 1.18.0-6ubuntu14.4 amd64 [installed]' },
                { text: 'openssh-server/jammy,now 1:8.9p1-3ubuntu0.4 amd64 [installed]' },
                { text: 'python3/jammy,now 3.10.6-1~22.04 amd64 [installed]' },
            ];
        }
        return [{ text: `apt: unknown command '${args[0]}'`, class: 'output-error' }];
    }

    cmd_tar(args) {
        if (args.length === 0) return [{ text: 'tar: missing operand', class: 'output-error' }];
        const flags = args[0];
        if (flags.includes('c')) {
            // Create archive
            const archiveName = args.find((a, i) => i > 0 && args[i-1] === '-f') || args[1];
            return [{ text: `[simulated] Created archive ${archiveName || 'archive.tar.gz'}`, class: 'output-success' }];
        }
        if (flags.includes('x')) {
            return [{ text: '[simulated] Extracted archive contents', class: 'output-success' }];
        }
        if (flags.includes('t')) {
            return [
                { text: 'drwxr-xr-x student/student   0 2026-04-16 08:00 projects/' },
                { text: '-rw-r--r-- student/student 256 2026-04-16 08:00 projects/hello.py' },
                { text: '-rw-r--r-- student/student 512 2026-04-16 08:00 projects/notes.txt' },
                { text: '-rw-r--r-- student/student 128 2026-04-16 08:00 projects/data.csv' }
            ];
        }
        return [{ text: 'tar: invalid option', class: 'output-error' }];
    }

    // ==================== ENVIRONMENT & SHELL ====================

    cmd_history() {
        return this.history.map((cmd, i) => ({ text: `  ${String(i + 1).padStart(4)}  ${cmd}` }));
    }

    cmd_export(args) {
        if (args.length === 0) {
            return Object.entries(this.env).map(([k, v]) => ({ text: `declare -x ${k}="${v}"` }));
        }
        for (const arg of args) {
            const eq = arg.indexOf('=');
            if (eq !== -1) { this.env[arg.slice(0, eq)] = arg.slice(eq + 1); }
        }
        return [];
    }

    cmd_env() { return Object.entries(this.env).map(([k, v]) => ({ text: `${k}=${v}` })); }

    cmd_printenv(args) {
        if (args.length > 0) {
            const val = this.env[args[0]];
            return val ? [{ text: val }] : [];
        }
        return this.cmd_env();
    }

    cmd_alias(args) {
        if (args.length === 0) {
            return Object.entries(this.aliases).map(([k, v]) => ({ text: `alias ${k}='${v}'` }));
        }
        const joined = args.join(' ');
        const eq = joined.indexOf('=');
        if (eq !== -1) {
            const name = joined.slice(0, eq);
            let value = joined.slice(eq + 1);
            if ((value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))) {
                value = value.slice(1, -1);
            }
            this.aliases[name] = value;
        }
        return [];
    }

    cmd_unalias(args) {
        if (args.length === 0) return [{ text: 'unalias: missing name', class: 'output-error' }];
        delete this.aliases[args[0]];
        return [];
    }

    cmd_source(args) {
        if (args.length === 0) return [{ text: 'source: missing filename', class: 'output-error' }];
        return [{ text: `[simulated] Sourced ${args[0]}`, class: 'output-success' }];
    }

    // ==================== UTILITIES ====================

    cmd_clear() { return [{ __clear: true }]; }

    cmd_exit() {
        return [{ text: 'logout', class: 'output-muted' },
                { text: 'Connection to linux-lab closed.', class: 'output-info' },
                { __exit: true }];
    }

    cmd_which(args) {
        if (args.length === 0) return [];
        const allCmds = Object.getOwnPropertyNames(CommandHandler.prototype)
            .filter(n => n.startsWith('cmd_')).map(n => n.slice(4));
        if (allCmds.includes(args[0])) return [{ text: `/usr/bin/${args[0]}` }];
        return [{ text: `${args[0]} not found`, class: 'output-error' }];
    }

    cmd_type(args) {
        if (args.length === 0) return [];
        const builtins = ['cd', 'export', 'alias', 'type', 'exit', 'source'];
        if (builtins.includes(args[0])) return [{ text: `${args[0]} is a shell builtin` }];
        if (this.aliases[args[0]]) return [{ text: `${args[0]} is aliased to '${this.aliases[args[0]]}'` }];
        return this.cmd_which(args);
    }

    cmd_basename(args) {
        if (args.length === 0) return [{ text: 'basename: missing operand', class: 'output-error' }];
        const parts = args[0].split('/');
        let name = parts[parts.length - 1] || parts[parts.length - 2];
        if (args[1]) name = name.replace(new RegExp(args[1].replace(/\./g, '\\.') + '$'), '');
        return [{ text: name }];
    }

    cmd_dirname(args) {
        if (args.length === 0) return [{ text: 'dirname: missing operand', class: 'output-error' }];
        const parts = args[0].split('/');
        parts.pop();
        return [{ text: parts.join('/') || '.' }];
    }

    cmd_realpath(args) {
        if (args.length === 0) return [{ text: 'realpath: missing operand', class: 'output-error' }];
        return [{ text: this.fs.resolvePath(args[0], this.cwd) }];
    }

    cmd_readlink(args) {
        const file = args[args.length - 1];
        if (!file) return [{ text: 'readlink: missing operand', class: 'output-error' }];
        if (args.includes('-f')) return [{ text: this.fs.resolvePath(file, this.cwd) }];
        const path = this.fs.resolvePath(file, this.cwd);
        const node = this.fs.getNode(path);
        if (node && node.symlink) return [{ text: node.symlink }];
        return [];
    }

    cmd_true() { return []; }
    cmd_false() { return []; }

    cmd_seq(args) {
        if (args.length === 0) return [];
        const start = args.length > 1 ? parseInt(args[0]) : 1;
        const end = parseInt(args[args.length - 1]);
        const lines = [];
        for (let i = start; i <= end; i++) lines.push({ text: String(i) });
        return lines;
    }

    cmd_sleep(args) {
        return [{ text: `[simulated] Sleeping for ${args[0] || '1'} seconds...`, class: 'output-muted' }];
    }

    cmd_yes(args) {
        const text = args.length > 0 ? args.join(' ') : 'y';
        const lines = [];
        for (let i = 0; i < 20; i++) lines.push({ text: text });
        lines.push({ text: '... (interrupted — would repeat forever)', class: 'output-muted' });
        return lines;
    }

    cmd_bc() {
        return [{ text: 'bc: interactive calculator (use echo "expression" | bc)', class: 'output-info' },
                { text: 'Example: echo "2 + 3 * 4" | bc', class: 'output-muted' }];
    }

    cmd_expr(args) {
        try {
            const expr = args.join(' ');
            // Simple arithmetic only
            const result = Function('"use strict"; return (' + expr.replace(/x/g, '*') + ')')();
            return [{ text: String(result) }];
        } catch {
            return [{ text: 'expr: syntax error', class: 'output-error' }];
        }
    }

    // ==================== HELP SYSTEM ====================

    cmd_help() {
        return [
            { text: 'Available commands:', class: 'output-header' },
            { text: '' },
            { text: '  Navigation:      ls, cd, pwd, find, tree, locate', class: 'output-info' },
            { text: '  File ops:        cat, touch, mkdir, rmdir, rm, cp, mv, ln', class: 'output-info' },
            { text: '  File viewing:    head, tail, wc, less, more, nl, tac, rev', class: 'output-info' },
            { text: '  Search/Filter:   grep, cut, awk, sed, sort, uniq, tr, diff, tee, xargs', class: 'output-info' },
            { text: '  File info:       stat, file, du, df, basename, dirname, realpath', class: 'output-info' },
            { text: '  Permissions:     chmod, chown, chgrp', class: 'output-info' },
            { text: '  System:          whoami, hostname, uname, date, cal, uptime, w, last, id', class: 'output-info' },
            { text: '  Processes:       ps, top, kill, killall, jobs, bg, fg', class: 'output-info' },
            { text: '  Resources:       free, df, du', class: 'output-info' },
            { text: '  Networking:      ping, curl, wget, ip, ifconfig, netstat, ss, ssh, scp', class: 'output-info' },
            { text: '  Admin:           sudo, su, apt, systemctl, service, tar', class: 'output-info' },
            { text: '  Environment:     env, export, alias, unalias, source, printenv', class: 'output-info' },
            { text: '  Utilities:       history, man, which, type, seq, expr, sleep, clear, exit', class: 'output-info' },
            { text: '' },
            { text: '  Type "man <command>" for detailed help.', class: 'output-muted' },
            { text: '  Type "tutorial" to start the interactive learning mode!', class: 'output-success' },
            { text: '  Use Tab for auto-completion, Up/Down for history.', class: 'output-muted' },
        ];
    }

    cmd_tutorial(args) {
        if (this.tutorialEngine) {
            return this.tutorialEngine.handleCommand(args);
        }
        return [{ text: 'Tutorial system not loaded.', class: 'output-error' }];
    }

    cmd_man(args) {
        if (args.length === 0) return [{ text: 'What manual page do you want?', class: 'output-error' }];
        const page = this._getManPage(args[0]);
        if (page) return page.split('\n').map(l => ({ text: l }));
        return [{ text: `No manual entry for ${args[0]}`, class: 'output-error' }];
    }

    _getManPage(cmd) {
        const pages = {
ls: `NAME
    ls - list directory contents

SYNOPSIS
    ls [-lah] [file...]

DESCRIPTION
    List information about files in the current directory.

    -a    show hidden files (starting with .)
    -l    long listing format (permissions, owner, size, date)
    -h    human-readable sizes (K, M, G) — use with -l

EXAMPLES
    ls                 List files in current directory
    ls -la             List ALL files with details
    ls -lh /var/log    List log files with human-readable sizes
    ls /etc            List files in /etc

UNDERSTANDING THE OUTPUT OF ls -l:
    -rw-r--r-- 1 student student  4096 Apr 16 08:00 file.txt
    |________| | |_____| |_____| |___| |__________| |______|
    permissions links owner  group  size   date      name

    Permission characters: r=read, w=write, x=execute
    First character: d=directory, -=file, l=symlink`,

cd: `NAME
    cd - change the working directory

SYNOPSIS
    cd [directory]

DESCRIPTION
    Change the current working directory.
    Without arguments, changes to home directory (~).

    cd ..         Go up one level
    cd ~          Go to home directory (/home/student)
    cd /path      Go to absolute path
    cd -          Go to previous directory (OLDPWD)

EXAMPLES
    cd projects        Enter the projects directory
    cd /var/log        Go to the log directory
    cd ../..           Go up two levels
    cd -               Toggle between current and previous directory`,

cat: `NAME
    cat - concatenate and print files

SYNOPSIS
    cat [-n] [file...]

DESCRIPTION
    Read files and print them to standard output.

    -n    number all output lines

EXAMPLES
    cat file.txt              Display file contents
    cat -n file.txt           Display with line numbers
    cat f1.txt f2.txt         Display multiple files
    cat file.txt | grep err   Pipe contents to grep`,

grep: `NAME
    grep - search for patterns in files

SYNOPSIS
    grep [-invce] PATTERN [FILE...]

DESCRIPTION
    Search for lines matching a pattern (regex) in files.
    One of the MOST USED commands in Linux!

    -i    case-insensitive search
    -n    show line numbers
    -v    invert match (show lines NOT matching)
    -c    count matching lines only

EXAMPLES
    grep "error" app.log           Find lines with "error"
    grep -i "ERROR" app.log        Case-insensitive search
    grep -n "TODO" *.py            Show line numbers
    grep -v "DEBUG" app.log        Exclude DEBUG lines
    grep -c "404" access.log       Count 404 errors
    cat file | grep pattern        Search piped input

    grep -in "error" /var/log/syslog    Combine flags

REAL-WORLD USES
    grep "Failed password" /var/log/auth.log   Find login failures
    ps aux | grep nginx                        Find nginx processes
    grep -r "TODO" /home/student/projects      Search recursively`,

chmod: `NAME
    chmod - change file mode (permissions)

SYNOPSIS
    chmod [-R] MODE FILE

DESCRIPTION
    Change who can read, write, or execute a file.
    MODE can be octal (numbers) or symbolic (letters).

OCTAL MODE (most common):
    Each digit represents: Owner, Group, Others
    Values: 4=read, 2=write, 1=execute (add them up)

    chmod 755 file    rwxr-xr-x  Owner: all, Others: read+exec
    chmod 644 file    rw-r--r--  Owner: read+write, Others: read
    chmod 700 file    rwx------  Owner only, no access for others
    chmod 600 file    rw-------  Owner read+write only (secrets!)
    chmod 777 file    rwxrwxrwx  Everyone can do everything (DANGEROUS!)

SYMBOLIC MODE:
    chmod u+x file    Add execute for owner (u=user/owner)
    chmod g+w file    Add write for group
    chmod o-r file    Remove read for others
    chmod a+x file    Add execute for all

    -R    Apply recursively to directory contents

EXAMPLES
    chmod 755 deploy.sh         Make script executable
    chmod 600 .ssh/id_rsa       Secure private key (required by SSH!)
    chmod -R 644 /var/www/html  Set web files readable
    chmod u+x script.sh         Quick way to make executable

COMMON PERMISSION PATTERNS
    755  Scripts, programs, directories
    644  Regular files, config files
    600  Private keys, passwords, secrets
    700  Private directories (e.g., .ssh)`,

chown: `NAME
    chown - change file owner and group

SYNOPSIS
    sudo chown [-R] OWNER[:GROUP] FILE

DESCRIPTION
    Change who owns a file. Requires root/sudo privileges!

    chown user file              Change owner only
    chown user:group file        Change owner AND group
    chown :group file            Change group only

    -R    Apply recursively to directory contents

EXAMPLES
    sudo chown root /etc/hosts           Make root own the file
    sudo chown student:developers app/   Change owner and group
    sudo chown -R www-data:www-data /var/www/   Web server ownership
    sudo chown student file.txt          Take ownership

WHY USE CHOWN?
    - Web server files need www-data ownership
    - Deployment scripts may need specific users
    - Fixing "Permission denied" errors
    - Security: ensure correct file ownership

COMMON REAL-WORLD USES
    sudo chown -R www-data:www-data /var/www/html
        Set web directory ownership for nginx/apache

    sudo chown root:root /etc/nginx/nginx.conf
        Ensure config file owned by root

    sudo chown -R student:developers /home/student/projects
        Give dev team access to project files`,

find: `NAME
    find - search for files in a directory hierarchy

SYNOPSIS
    find [PATH] [-name PATTERN] [-type TYPE]

DESCRIPTION
    Search for files and directories matching criteria.

    -name PATTERN    Match by filename (supports * and ? wildcards)
    -type f          Files only
    -type d          Directories only

EXAMPLES
    find . -name "*.txt"           Find all .txt files here and below
    find / -name "nginx.conf"      Find nginx config anywhere
    find . -name "*.log" -type f   Find only log files (not dirs)
    find /home -name "*.py"        Find Python files in /home
    find . -name "*.sh"            Find all shell scripts

REAL-WORLD USES
    find /var/log -name "*.log"    Find all log files
    find . -name "*.tmp" | xargs rm    Find and delete temp files`,

sed: `NAME
    sed - stream editor for filtering and transforming text

SYNOPSIS
    sed [-i] 's/PATTERN/REPLACEMENT/FLAGS' [FILE]

DESCRIPTION
    Find and replace text in files or streams.

    s/old/new/       Replace first match on each line
    s/old/new/g      Replace ALL matches on each line (global)
    s/old/new/gi     Global + case-insensitive
    /pattern/d       Delete lines matching pattern
    -i               Edit file in-place (modify the actual file)

EXAMPLES
    sed 's/error/warning/' file.txt              Replace first match per line
    sed 's/error/warning/g' file.txt             Replace ALL matches
    sed -i 's/localhost/0.0.0.0/g' config.ini    Edit file directly
    sed '/DEBUG/d' app.log                       Remove DEBUG lines
    cat file | sed 's/old/new/g'                 Use with pipes

REAL-WORLD USES
    sed -i 's/debug=true/debug=false/g' config.ini
        Toggle debug mode in config

    sed '/^#/d' config.ini
        Remove comment lines

    cat app.log | sed 's/ERROR/***ERROR***/g'
        Highlight errors in output`,

awk: `NAME
    awk - pattern scanning and processing language

SYNOPSIS
    awk [-F SEPARATOR] '{print $N}' [FILE]

DESCRIPTION
    Extract and process columns (fields) from text.
    By default, fields are separated by whitespace.

    $0    Entire line
    $1    First field
    $2    Second field
    $NF   Last field
    -F    Set field separator (default: whitespace)

EXAMPLES
    awk '{print $1}' file.txt              Print first column
    awk '{print $1, $3}' file.txt          Print columns 1 and 3
    awk -F: '{print $1}' /etc/passwd       Print usernames (: separated)
    awk -F, '{print $2}' data.csv          Print 2nd column of CSV

REAL-WORLD USES
    ps aux | awk '{print $1, $2, $11}'         Show user, PID, command
    df -h | awk '{print $1, $5}'               Show filesystem and usage%
    cat access.log | awk '{print $1}' | sort | uniq -c | sort -rn
        Count requests per IP address`,

cut: `NAME
    cut - remove sections from each line of files

SYNOPSIS
    cut -d DELIMITER -f FIELDS [FILE]

DESCRIPTION
    Extract specific columns from text using a delimiter.

    -d    Delimiter character (default: TAB)
    -f    Field numbers (1-based): 1,3 or 2-4

EXAMPLES
    cut -d: -f1 /etc/passwd                Get usernames
    cut -d, -f1,3 data.csv                 Get columns 1 and 3 from CSV
    cut -d: -f1,3 /etc/passwd              Get username and UID
    echo "a:b:c:d" | cut -d: -f2           Output: b

REAL-WORLD USES
    cut -d: -f1 /etc/passwd | sort         List all users sorted
    cat users.txt | cut -d: -f1,3          Extract name and status`,

sudo: `NAME
    sudo - execute a command as root (superuser)

SYNOPSIS
    sudo COMMAND [ARGS...]

DESCRIPTION
    Run a command with root (administrator) privileges.
    Essential for system administration tasks!

    sudo command       Run single command as root
    sudo -i            Open root shell (interactive)

EXAMPLES
    sudo apt update                    Update package list
    sudo systemctl restart nginx       Restart web server
    sudo chown root:root /etc/hosts    Change file ownership
    sudo cat /etc/shadow               Read protected files
    sudo rm -rf /tmp/old               Delete as root
    sudo -i                            Become root user

WHY SUDO?
    Regular users can't:
    - Install/remove packages (apt)
    - Start/stop services (systemctl)
    - Change file ownership (chown)
    - Edit system config files
    - Bind to ports below 1024

BEST PRACTICES
    - Use sudo for individual commands, not sudo -i
    - Don't run everything as root
    - sudo logs all commands to /var/log/auth.log`,

systemctl: `NAME
    systemctl - control the systemd system and services

SYNOPSIS
    sudo systemctl {start|stop|restart|status|enable|disable} SERVICE

DESCRIPTION
    Manage system services (daemons). Most actions need sudo.

    status SERVICE     Check if service is running
    start SERVICE      Start a service
    stop SERVICE       Stop a service
    restart SERVICE    Stop then start a service
    reload SERVICE     Reload config without stopping
    enable SERVICE     Start on boot
    disable SERVICE    Don't start on boot
    list-units         List all services

EXAMPLES
    systemctl status nginx            Check nginx status
    sudo systemctl restart nginx      Restart nginx
    sudo systemctl stop mysql         Stop MySQL
    sudo systemctl enable nginx       Start nginx on boot
    systemctl list-units              List all services

REAL-WORLD SCENARIO
    # After editing nginx config:
    sudo systemctl reload nginx
    systemctl status nginx

    # Install and enable a new service:
    sudo apt install postgresql
    sudo systemctl start postgresql
    sudo systemctl enable postgresql`,

tar: `NAME
    tar - archive files (create/extract .tar.gz archives)

SYNOPSIS
    tar [czxvf] [ARCHIVE] [FILES...]

DESCRIPTION
    Create or extract compressed archives.

    c     Create a new archive
    x     Extract files from archive
    z     Use gzip compression (.tar.gz)
    v     Verbose (show files being processed)
    f     Specify archive filename
    t     List contents of archive

EXAMPLES
    tar -czf backup.tar.gz /home/student/projects
        Create compressed archive of projects

    tar -xzf backup.tar.gz
        Extract a .tar.gz archive

    tar -tzf backup.tar.gz
        List contents without extracting

    tar -czf logs-$(date +%Y%m%d).tar.gz /var/log/
        Create dated backup of logs`,

pipe: `NAME
    | (pipe) - connect commands together

DESCRIPTION
    Pipes send the output of one command as input to another.
    This is one of the MOST POWERFUL Linux concepts!

    command1 | command2 | command3

EXAMPLES
    cat file.txt | grep "error"
        Search file for "error" lines

    ps aux | grep nginx
        Find nginx processes

    cat data.csv | sort | head -n 5
        Sort data and show first 5 lines

    cat access.log | awk '{print $1}' | sort | uniq -c | sort -rn
        Count requests per IP, sorted by frequency

    history | grep "git"
        Find past git commands

    ls -la | wc -l
        Count files in directory

    cat /etc/passwd | cut -d: -f1 | sort
        List all usernames sorted`,

ip: `NAME
    ip - show / manipulate network configuration

SYNOPSIS
    ip [addr|route|link]

DESCRIPTION
    Modern replacement for ifconfig. Shows network info.

    ip addr         Show IP addresses of all interfaces
    ip route        Show routing table
    ip a            Short for "ip addr"

EXAMPLES
    ip addr                    Show all IP addresses
    ip route                   Show default gateway
    ip a show eth0             Show specific interface`,

ping: `NAME
    ping - test network connectivity

SYNOPSIS
    ping [-c COUNT] HOST

DESCRIPTION
    Send ICMP packets to test if a host is reachable.

    -c COUNT    Send only COUNT packets (default: 4 in simulation)

EXAMPLES
    ping google.com            Test internet connectivity
    ping -c 3 192.168.1.1      Send 3 pings to gateway
    ping localhost              Test local network stack`,

curl: `NAME
    curl - transfer data from or to a server

SYNOPSIS
    curl [OPTIONS] URL

DESCRIPTION
    Fetch content from URLs. Widely used for API testing.

EXAMPLES
    curl http://localhost              Fetch local web page
    curl -I http://example.com         Show headers only
    curl http://api.example.com/users  Fetch API data`,

apt: `NAME
    apt - package manager (install/remove software)

SYNOPSIS
    sudo apt {update|install|remove|search|list} [PACKAGE]

DESCRIPTION
    Install, update, and remove software packages.
    Most operations need sudo!

    update              Refresh package list
    install PACKAGE     Install a package
    remove PACKAGE      Remove a package
    search TERM         Search for packages
    list --installed    List installed packages

EXAMPLES
    sudo apt update                     Refresh package list
    sudo apt install nginx              Install nginx
    sudo apt remove nginx               Remove nginx
    apt search python                   Find Python packages
    apt list --installed                List what's installed

COMMON WORKFLOW
    sudo apt update                     Always update first!
    sudo apt install package-name       Then install`,

ln: `NAME
    ln - make links between files

SYNOPSIS
    ln [-s] TARGET LINK_NAME

DESCRIPTION
    Create links (shortcuts) to files.

    -s    Create symbolic (soft) link — most common
    Without -s creates hard link

    Symbolic link: pointer to a path (can break if target moves)
    Hard link: pointer to file data (stays valid if target renamed)

EXAMPLES
    ln -s /var/log/syslog ~/syslog      Create shortcut to syslog
    ln -s ../shared/config.ini config   Relative symbolic link
    ln file.txt file-hardlink.txt       Create hard link`,

stat: `NAME
    stat - display detailed file information

SYNOPSIS
    stat FILE

DESCRIPTION
    Show detailed information about a file: size, permissions,
    owner, timestamps, and more.

EXAMPLES
    stat file.txt              Show all file details
    stat /etc/passwd           Check system file info`,

du: `NAME
    du - estimate file/directory disk usage

SYNOPSIS
    du [-sh] [PATH]

DESCRIPTION
    Show how much disk space files and directories use.

    -s    Summary (total only, not each subdirectory)
    -h    Human-readable sizes (K, M, G)

EXAMPLES
    du -sh .                   Size of current directory
    du -sh /home/student       Size of home directory
    du -h projects/            Size of each subdirectory`,

kill: `NAME
    kill - send a signal to a process

SYNOPSIS
    kill [-SIGNAL] PID

DESCRIPTION
    Send signals to processes. Default signal: TERM (graceful stop).

    kill PID          Graceful shutdown (SIGTERM)
    kill -9 PID       Force kill (SIGKILL) — use as last resort!
    kill -HUP PID     Reload config (SIGHUP)

EXAMPLES
    ps aux | grep nginx        Find nginx PID
    kill 551                   Gracefully stop process 551
    kill -9 551                Force kill (when graceful fails)
    killall nginx              Kill all nginx processes`,

diff: `NAME
    diff - compare files line by line

SYNOPSIS
    diff FILE1 FILE2

DESCRIPTION
    Show differences between two files.
    Lines with - are only in file1, + only in file2.

EXAMPLES
    diff old.conf new.conf     Compare config versions
    diff file1.txt file2.txt   See what changed`,

tee: `NAME
    tee - read from stdin, write to stdout AND files

SYNOPSIS
    command | tee [-a] FILE

DESCRIPTION
    Send output to screen AND to a file simultaneously.

    -a    Append to file instead of overwriting

EXAMPLES
    ls -la | tee filelist.txt          Save ls output to file AND show it
    echo "log entry" | tee -a log.txt  Append to log AND show on screen`,

xargs: `NAME
    xargs - build and execute commands from standard input

SYNOPSIS
    command | xargs COMMAND

DESCRIPTION
    Takes input lines and runs a command for each one.

EXAMPLES
    find . -name "*.tmp" | xargs rm      Delete all .tmp files found
    cat urls.txt | xargs curl             Fetch each URL in the list`,

        };
        return pages[cmd] || null;
    }

    // Tab completion helper
    getCompletions(partial, cwd) {
        const parts = partial.split('/');
        const prefix = parts.pop();
        const dirPath = parts.length > 0
            ? this.fs.resolvePath(parts.join('/'), cwd)
            : cwd;

        const items = this.fs.listDir(dirPath);
        if (!items) return [];

        return items
            .filter(item => item.name.startsWith(prefix))
            .map(item => {
                const base = parts.length > 0 ? parts.join('/') + '/' : '';
                return base + item.name + (item.type === 'dir' ? '/' : '');
            });
    }
}
