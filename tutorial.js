// Interactive Tutorial System
class TutorialEngine {
    constructor(cmdHandler) {
        this.cmd = cmdHandler;
        this.currentLesson = null;
        this.currentStep = 0;
        this.lessons = this._buildLessons();
    }

    _buildLessons() {
        return [
            // ========== LESSON 1: NAVIGATION ==========
            {
                id: 1,
                title: 'Navigation Basics',
                description: 'Learn to move around the filesystem like a pro',
                steps: [
                    {
                        instruction: 'First, let\'s see where you are. Type: pwd',
                        hint: 'pwd = Print Working Directory',
                        validate: (input) => input.trim() === 'pwd',
                        successMsg: 'You\'re in /home/student — this is your home directory (also called ~)'
                    },
                    {
                        instruction: 'Now list the files here. Type: ls',
                        hint: 'ls = List files and directories',
                        validate: (input) => input.trim() === 'ls',
                        successMsg: 'You can see directories (in blue) and files. Let\'s see more details!'
                    },
                    {
                        instruction: 'Get detailed info with: ls -la',
                        hint: '-l = long format, -a = show hidden files (starting with .)',
                        validate: (input) => input.trim() === 'ls -la' || input.trim() === 'ls -al',
                        successMsg: 'Now you see permissions, owner, size, and date! Hidden files start with a dot (.bashrc, .profile)'
                    },
                    {
                        instruction: 'Enter the projects directory: cd projects',
                        hint: 'cd = Change Directory',
                        validate: (input) => input.trim() === 'cd projects',
                        successMsg: 'Notice how the prompt changed to show ~/projects!'
                    },
                    {
                        instruction: 'List files here: ls',
                        validate: (input) => input.trim() === 'ls',
                        successMsg: 'You can see project files! Let\'s go back.'
                    },
                    {
                        instruction: 'Go back to parent directory: cd ..',
                        hint: '.. means "parent directory", . means "current directory"',
                        validate: (input) => input.trim() === 'cd ..',
                        successMsg: 'Great! You\'re back in your home directory.'
                    },
                    {
                        instruction: 'Go to home with just: cd',
                        hint: 'cd without arguments always goes home',
                        validate: (input) => input.trim() === 'cd' || input.trim() === 'cd ~',
                        successMsg: 'Lesson complete! You now know: pwd, ls, ls -la, cd, cd .., cd ~'
                    }
                ]
            },

            // ========== LESSON 2: FILES ==========
            {
                id: 2,
                title: 'Creating & Managing Files',
                description: 'Create, copy, move, and delete files and directories',
                steps: [
                    {
                        instruction: 'Create a new directory called "practice": mkdir practice',
                        validate: (input) => input.trim() === 'mkdir practice',
                        successMsg: 'Directory created! mkdir = Make Directory'
                    },
                    {
                        instruction: 'Enter it: cd practice',
                        validate: (input) => input.trim() === 'cd practice',
                        successMsg: 'You\'re inside your new directory.'
                    },
                    {
                        instruction: 'Create an empty file: touch hello.txt',
                        hint: 'touch creates an empty file (or updates timestamp of existing file)',
                        validate: (input) => input.trim() === 'touch hello.txt',
                        successMsg: 'File created! It\'s empty for now.'
                    },
                    {
                        instruction: 'Write text to it: echo "Hello World" > hello.txt',
                        hint: '> redirects output TO a file (overwrites). >> appends.',
                        validate: (input) => input.includes('echo') && input.includes('>') && input.includes('hello.txt'),
                        successMsg: 'You just wrote to a file using output redirection (>)!'
                    },
                    {
                        instruction: 'Read the file: cat hello.txt',
                        validate: (input) => input.trim() === 'cat hello.txt',
                        successMsg: 'cat displays file contents. Short for "concatenate".'
                    },
                    {
                        instruction: 'Copy the file: cp hello.txt backup.txt',
                        validate: (input) => input.trim() === 'cp hello.txt backup.txt',
                        successMsg: 'File copied! cp = Copy'
                    },
                    {
                        instruction: 'Rename backup.txt: mv backup.txt greeting.txt',
                        hint: 'mv moves OR renames files',
                        validate: (input) => input.trim() === 'mv backup.txt greeting.txt',
                        successMsg: 'Renamed! mv works for both moving and renaming.'
                    },
                    {
                        instruction: 'Check both files exist: ls',
                        validate: (input) => input.trim() === 'ls',
                        successMsg: 'Both files are there!'
                    },
                    {
                        instruction: 'Delete greeting.txt: rm greeting.txt',
                        hint: 'rm = Remove. Be careful — there\'s no trash/recycle bin!',
                        validate: (input) => input.trim() === 'rm greeting.txt',
                        successMsg: 'Deleted! Remember: rm is permanent. There\'s no undo!'
                    },
                    {
                        instruction: 'Go back and clean up: cd ..',
                        validate: (input) => input.trim() === 'cd ..',
                        successMsg: 'Lesson complete! You learned: mkdir, touch, echo >, cat, cp, mv, rm'
                    }
                ]
            },

            // ========== LESSON 3: GREP ==========
            {
                id: 3,
                title: 'Searching with grep',
                description: 'Find text patterns in files — one of the most used commands',
                steps: [
                    {
                        instruction: 'Go to the logs directory: cd ~/logs',
                        validate: (input) => input.trim() === 'cd ~/logs' || input.trim() === 'cd logs',
                        successMsg: 'This directory has log files we can search through.'
                    },
                    {
                        instruction: 'See what\'s here: ls',
                        validate: (input) => input.trim() === 'ls',
                        successMsg: 'We have app.log, access.log, and errors.log to work with.'
                    },
                    {
                        instruction: 'Find all ERROR lines: grep ERROR app.log',
                        hint: 'grep searches for a pattern in a file. Matches are highlighted!',
                        validate: (input) => input.includes('grep') && input.includes('ERROR') && input.includes('app.log'),
                        successMsg: 'grep found and highlighted all lines containing "ERROR"!'
                    },
                    {
                        instruction: 'Case-insensitive search: grep -i error app.log',
                        hint: '-i makes grep ignore case (Error, ERROR, error all match)',
                        validate: (input) => input.includes('grep') && input.includes('-i') && input.includes('app.log'),
                        successMsg: 'Now it finds error, Error, ERROR — all variations!'
                    },
                    {
                        instruction: 'Show line numbers: grep -n WARN app.log',
                        hint: '-n shows which line number each match is on',
                        validate: (input) => input.includes('grep') && input.includes('-n') && input.includes('app.log'),
                        successMsg: 'Line numbers help you find exactly where issues are!'
                    },
                    {
                        instruction: 'Count errors: grep -c ERROR app.log',
                        hint: '-c counts matching lines instead of showing them',
                        validate: (input) => input.includes('grep') && input.includes('-c') && input.includes('app.log'),
                        successMsg: 'Quick way to count occurrences!'
                    },
                    {
                        instruction: 'Exclude DEBUG lines: grep -v INFO app.log',
                        hint: '-v inverts the match — shows lines that DON\'T match',
                        validate: (input) => input.includes('grep') && input.includes('-v') && input.includes('app.log'),
                        successMsg: 'The -v flag is super useful for filtering out noise. Now try searching access.log!'
                    },
                    {
                        instruction: 'Find suspicious IPs in access log: grep 10.0.0.5 access.log',
                        validate: (input) => input.includes('grep') && input.includes('10.0.0.5') && input.includes('access.log'),
                        successMsg: 'This is how sysadmins investigate suspicious activity in real life! Lesson complete!'
                    }
                ]
            },

            // ========== LESSON 4: PERMISSIONS ==========
            {
                id: 4,
                title: 'File Permissions (chmod, chown)',
                description: 'Understand and change who can read, write, and execute files',
                steps: [
                    {
                        instruction: 'Go to projects: cd ~/projects',
                        validate: (input) => input.trim() === 'cd ~/projects' || input.trim() === 'cd projects',
                        successMsg: 'Let\'s look at file permissions here.'
                    },
                    {
                        instruction: 'Check permissions: ls -la',
                        hint: 'The first column shows permissions like -rw-r--r-- or drwxr-xr-x',
                        validate: (input) => input.trim() === 'ls -la' || input.trim() === 'ls -al',
                        successMsg: 'Look at the permission strings! Format: [type][owner][group][others]\n  d = directory, - = file\n  r = read(4), w = write(2), x = execute(1)'
                    },
                    {
                        instruction: 'Check deploy.sh permissions: stat deploy.sh',
                        validate: (input) => input.includes('stat') && input.includes('deploy.sh'),
                        successMsg: 'stat shows detailed file info including permissions, owner, and timestamps.'
                    },
                    {
                        instruction: 'Make hello.py executable: chmod 755 hello.py',
                        hint: '7=rwx(owner), 5=r-x(group), 5=r-x(others). 4+2+1=7, 4+0+1=5',
                        validate: (input) => input.includes('chmod') && input.includes('755') && input.includes('hello.py'),
                        successMsg: 'Now hello.py is executable by everyone! (rwxr-xr-x)'
                    },
                    {
                        instruction: 'Make config.ini private: chmod 600 config.ini',
                        hint: '600 = rw------- (only owner can read/write, nobody else)',
                        validate: (input) => input.includes('chmod') && input.includes('600') && input.includes('config.ini'),
                        successMsg: 'Only you can read config.ini now. Use 600 for files with passwords!'
                    },
                    {
                        instruction: 'Use symbolic mode — add execute: chmod u+x deploy.sh',
                        hint: 'u=user/owner, g=group, o=others, a=all. +=add, -=remove',
                        validate: (input) => input.includes('chmod') && input.includes('+x') && input.includes('deploy.sh'),
                        successMsg: 'Symbolic mode is another way to set permissions: u+x adds execute for owner.'
                    },
                    {
                        instruction: 'Change ownership (needs sudo): sudo chown root:root Makefile',
                        hint: 'chown changes the owner and/or group. Format: chown owner:group file',
                        validate: (input) => input.includes('sudo') && input.includes('chown') && input.includes('Makefile'),
                        successMsg: 'Ownership changed! chown needs sudo because only root can change file owners. Lesson complete!'
                    }
                ]
            },

            // ========== LESSON 5: PIPES & REDIRECTION ==========
            {
                id: 5,
                title: 'Pipes & Text Processing',
                description: 'Chain commands together — the real power of Linux',
                steps: [
                    {
                        instruction: 'Go to projects: cd ~/projects',
                        validate: (input) => input.trim().startsWith('cd'),
                        successMsg: 'Let\'s learn about combining commands!'
                    },
                    {
                        instruction: 'Extract names from CSV: cut -d, -f2 data.csv',
                        hint: 'cut extracts columns. -d sets delimiter (,), -f picks field number',
                        validate: (input) => input.includes('cut') && input.includes('data.csv'),
                        successMsg: 'cut extracted just the names column! Very useful for CSV data.'
                    },
                    {
                        instruction: 'Sort the data: sort data.csv',
                        validate: (input) => input.includes('sort') && input.includes('data.csv'),
                        successMsg: 'Data sorted alphabetically! sort has -n (numeric) and -r (reverse) flags too.'
                    },
                    {
                        instruction: 'Now PIPE them together: cat data.csv | cut -d, -f2 | sort',
                        hint: '| (pipe) sends output of one command as input to the next',
                        validate: (input) => input.includes('|') && input.includes('cut') && input.includes('sort'),
                        successMsg: 'You just extracted names AND sorted them in one command! Pipes are incredibly powerful.'
                    },
                    {
                        instruction: 'Extract usernames from users.txt: awk -F: \'{print $1}\' users.txt',
                        hint: 'awk processes columns. -F: sets : as delimiter. $1 = first column.',
                        validate: (input) => input.includes('awk') && input.includes('users.txt'),
                        successMsg: 'awk is like a mini programming language for text processing!'
                    },
                    {
                        instruction: 'Find active users: grep active users.txt | cut -d: -f1',
                        validate: (input) => input.includes('grep') && input.includes('active') && input.includes('|'),
                        successMsg: 'Nice! You filtered for active users then extracted just their names.'
                    },
                    {
                        instruction: 'Replace text with sed: sed \'s/active/ACTIVE/g\' users.txt',
                        hint: 'sed s/old/new/g replaces text. s=substitute, g=global (all matches)',
                        validate: (input) => input.includes('sed') && input.includes('users.txt'),
                        successMsg: 'sed is the stream editor — perfect for find & replace! Lesson complete!'
                    }
                ]
            },

            // ========== LESSON 6: SYSTEM ADMIN ==========
            {
                id: 6,
                title: 'System Administration',
                description: 'Manage services, packages, processes — real sysadmin tasks',
                steps: [
                    {
                        instruction: 'Check who you are: whoami',
                        validate: (input) => input.trim() === 'whoami',
                        successMsg: 'You\'re "student". Let\'s see what groups you belong to.'
                    },
                    {
                        instruction: 'Check your user info: id',
                        validate: (input) => input.trim() === 'id',
                        successMsg: 'You\'re in the sudo and developers groups! sudo group means you can use sudo.'
                    },
                    {
                        instruction: 'Check system info: uname -a',
                        validate: (input) => input.trim() === 'uname -a',
                        successMsg: 'Linux kernel version, architecture (x86_64), and more!'
                    },
                    {
                        instruction: 'Check running processes: ps aux',
                        validate: (input) => input.trim() === 'ps aux' || input.trim() === 'ps -ef',
                        successMsg: 'You can see all processes: nginx, sshd, node, and your bash session!'
                    },
                    {
                        instruction: 'Check nginx status: systemctl status nginx',
                        hint: 'systemctl manages services (daemons) on modern Linux',
                        validate: (input) => input.includes('systemctl') && input.includes('status') && input.includes('nginx'),
                        successMsg: 'nginx is active (running)! systemctl is how you manage services.'
                    },
                    {
                        instruction: 'Check disk space: df -h',
                        hint: '-h = human-readable (shows GB instead of bytes)',
                        validate: (input) => input.trim() === 'df -h',
                        successMsg: 'You can see total, used, and available space for each disk.'
                    },
                    {
                        instruction: 'Check memory: free -h',
                        validate: (input) => input.trim() === 'free -h',
                        successMsg: 'Shows RAM and swap usage. Very useful for troubleshooting!'
                    },
                    {
                        instruction: 'Install a package (simulated): sudo apt install htop',
                        hint: 'apt is the package manager. Always run with sudo!',
                        validate: (input) => input.includes('sudo') && input.includes('apt') && input.includes('install'),
                        successMsg: 'Package installed! In real Linux, apt downloads and installs software from repositories.'
                    },
                    {
                        instruction: 'Check network config: ip addr',
                        hint: 'ip addr shows all network interfaces and IP addresses',
                        validate: (input) => input.includes('ip') && (input.includes('addr') || input.includes(' a')),
                        successMsg: 'You can see eth0 with IP 192.168.1.100. This is how you find your server\'s IP! Lesson complete!'
                    }
                ]
            },

            // ========== LESSON 7: LOG ANALYSIS ==========
            {
                id: 7,
                title: 'Real-World: Log Analysis',
                description: 'Analyze log files like a sysadmin investigating an incident',
                steps: [
                    {
                        instruction: 'Go to log files: cd ~/logs',
                        validate: (input) => input.includes('cd') && input.includes('log'),
                        successMsg: 'These are application logs. Let\'s investigate!'
                    },
                    {
                        instruction: 'Check what happened recently: tail -n 5 app.log',
                        hint: 'tail shows the END of a file — newest entries in logs',
                        validate: (input) => input.includes('tail') && input.includes('app.log'),
                        successMsg: 'Looks like there was a crash! OutOfMemoryError followed by a restart.'
                    },
                    {
                        instruction: 'Find all errors: grep ERROR app.log',
                        validate: (input) => input.includes('grep') && input.includes('ERROR') && input.includes('app.log'),
                        successMsg: 'Multiple errors: Redis timeout, NullPointerException, OutOfMemory, and a crash!'
                    },
                    {
                        instruction: 'Count total errors: grep -c ERROR app.log',
                        validate: (input) => input.includes('grep') && input.includes('-c') && input.includes('ERROR'),
                        successMsg: 'Now you know how many errors occurred.'
                    },
                    {
                        instruction: 'Find warnings too: grep -c WARN app.log',
                        validate: (input) => input.includes('grep') && input.includes('-c') && input.includes('WARN'),
                        successMsg: 'Warnings often predict upcoming errors. Memory warning at 85% came before OutOfMemory!'
                    },
                    {
                        instruction: 'Check who accessed the app: cat access.log | awk \'{print $1}\' | sort | uniq',
                        hint: 'This pipeline: gets IPs → sorts them → removes duplicates',
                        validate: (input) => input.includes('|') && (input.includes('awk') || input.includes('cut')),
                        successMsg: 'You found all unique IPs! Notice 10.0.0.5 — that\'s suspicious (it got 403 Forbidden). This is how real security analysis works! Lesson complete!'
                    }
                ]
            },

            // ========== LESSON 8: NETWORKING ==========
            {
                id: 8,
                title: 'Networking Basics',
                description: 'Test connectivity, check ports, and fetch data',
                steps: [
                    {
                        instruction: 'Test connectivity: ping -c 3 google.com',
                        hint: 'ping sends packets to test if a host is reachable. -c limits packet count.',
                        validate: (input) => input.includes('ping'),
                        successMsg: 'Packets sent and received! 0% loss means the host is reachable.'
                    },
                    {
                        instruction: 'Check your IP address: ip addr',
                        validate: (input) => input.includes('ip') && (input.includes('addr') || input.includes(' a')),
                        successMsg: 'Your IP is 192.168.1.100 on the eth0 interface.'
                    },
                    {
                        instruction: 'See listening ports: netstat -tulnp',
                        hint: 'Shows which services are listening on which ports',
                        validate: (input) => input.includes('netstat') || input.includes('ss'),
                        successMsg: 'SSH on port 22, nginx on 80, node on 3000 and 8080. This is critical for debugging!'
                    },
                    {
                        instruction: 'Fetch a web page: curl http://localhost',
                        validate: (input) => input.includes('curl'),
                        successMsg: 'curl fetched the HTML from the local web server! curl is essential for API testing. Lesson complete!'
                    }
                ]
            }
        ];
    }

    handleCommand(args) {
        if (args.length === 0 || args[0] === 'list') {
            return this._showLessonList();
        }

        if (args[0] === 'start') {
            const num = parseInt(args[1]);
            if (num && num >= 1 && num <= this.lessons.length) {
                return this._startLesson(num - 1);
            }
            return [{ text: `Usage: tutorial start <1-${this.lessons.length}>`, class: 'output-error' }];
        }

        if (args[0] === 'stop' || args[0] === 'quit' || args[0] === 'exit') {
            return this._stopLesson();
        }

        if (args[0] === 'hint') {
            return this._showHint();
        }

        if (args[0] === 'skip') {
            return this._skipStep();
        }

        const num = parseInt(args[0]);
        if (num && num >= 1 && num <= this.lessons.length) {
            return this._startLesson(num - 1);
        }

        return [
            { text: 'Tutorial Commands:', class: 'output-header' },
            { text: '  tutorial              List all lessons', class: 'output-info' },
            { text: '  tutorial start <N>    Start lesson N', class: 'output-info' },
            { text: '  tutorial hint         Get a hint for current step', class: 'output-info' },
            { text: '  tutorial skip         Skip current step', class: 'output-info' },
            { text: '  tutorial stop         Stop current lesson', class: 'output-info' },
        ];
    }

    _showLessonList() {
        const lines = [
            { text: '', class: 'output-line' },
            { text: '  ╔══════════════════════════════════════════════════╗', class: 'output-info' },
            { text: '  ║        INTERACTIVE LINUX TUTORIAL                ║', class: 'output-info' },
            { text: '  ║        Learn by doing — not just reading!        ║', class: 'output-info' },
            { text: '  ╚══════════════════════════════════════════════════╝', class: 'output-info' },
            { text: '' },
        ];

        for (const lesson of this.lessons) {
            const active = this.currentLesson === lesson.id - 1 ? ' (IN PROGRESS)' : '';
            lines.push({
                text: `  ${lesson.id}. ${lesson.title}${active}`,
                class: active ? 'output-success' : 'output-header'
            });
            lines.push({
                text: `     ${lesson.description}`,
                class: 'output-muted'
            });
        }

        lines.push({ text: '' });
        lines.push({ text: '  Type: tutorial start <number>  (e.g., tutorial start 1)', class: 'output-success' });
        lines.push({ text: '' });
        return lines;
    }

    _startLesson(index) {
        this.currentLesson = index;
        this.currentStep = 0;
        const lesson = this.lessons[index];
        const step = lesson.steps[0];

        return [
            { text: '' },
            { text: `  ── Lesson ${lesson.id}: ${lesson.title} ──`, class: 'output-header' },
            { text: `  ${lesson.description}`, class: 'output-muted' },
            { text: '' },
            { text: `  Step 1/${lesson.steps.length}:`, class: 'output-info' },
            { text: `  → ${step.instruction}`, class: 'output-success' },
            { text: '' },
            { text: '  (Type "tutorial hint" for help, "tutorial skip" to skip)', class: 'output-muted' },
            { text: '' }
        ];
    }

    _stopLesson() {
        if (this.currentLesson === null) {
            return [{ text: 'No lesson in progress.', class: 'output-muted' }];
        }
        this.currentLesson = null;
        this.currentStep = 0;
        return [{ text: 'Tutorial stopped. Type "tutorial" to see lessons.', class: 'output-info' }];
    }

    _showHint() {
        if (this.currentLesson === null) {
            return [{ text: 'No lesson in progress. Type "tutorial" to start.', class: 'output-muted' }];
        }
        const lesson = this.lessons[this.currentLesson];
        const step = lesson.steps[this.currentStep];
        if (step.hint) {
            return [{ text: `  Hint: ${step.hint}`, class: 'output-warning' }];
        }
        return [{ text: `  Just type: ${step.instruction.split(': ').pop()}`, class: 'output-warning' }];
    }

    _skipStep() {
        if (this.currentLesson === null) {
            return [{ text: 'No lesson in progress.', class: 'output-muted' }];
        }
        return this._advanceStep();
    }

    // Called by terminal.js BEFORE executing a command to check tutorial validation
    checkInput(input) {
        if (this.currentLesson === null) return null;

        const lesson = this.lessons[this.currentLesson];
        const step = lesson.steps[this.currentStep];

        if (step.validate(input)) {
            // Return post-execution callback
            return () => this._advanceStep(step.successMsg);
        }
        return null;
    }

    _advanceStep(successMsg) {
        const lesson = this.lessons[this.currentLesson];
        this.currentStep++;

        const lines = [];

        if (successMsg) {
            lines.push({ text: '' });
            lines.push({ text: `  ✓ ${successMsg}`, class: 'output-success' });
        }

        if (this.currentStep >= lesson.steps.length) {
            // Lesson complete
            lines.push({ text: '' });
            lines.push({ text: `  ══════════════════════════════════════════`, class: 'output-success' });
            lines.push({ text: `  ✓ LESSON ${lesson.id} COMPLETE: ${lesson.title}`, class: 'output-success' });
            lines.push({ text: `  ══════════════════════════════════════════`, class: 'output-success' });

            if (this.currentLesson + 1 < this.lessons.length) {
                const next = this.lessons[this.currentLesson + 1];
                lines.push({ text: '' });
                lines.push({ text: `  Next: Lesson ${next.id} — ${next.title}`, class: 'output-info' });
                lines.push({ text: `  Type: tutorial start ${next.id}`, class: 'output-info' });
            } else {
                lines.push({ text: '' });
                lines.push({ text: '  You\'ve completed ALL lessons! You\'re ready for real Linux.', class: 'output-success' });
                lines.push({ text: '  Keep practicing by exploring the filesystem and trying commands.', class: 'output-muted' });
            }
            lines.push({ text: '' });

            this.currentLesson = null;
            this.currentStep = 0;
            return lines;
        }

        // Show next step
        const nextStep = lesson.steps[this.currentStep];
        lines.push({ text: '' });
        lines.push({ text: `  Step ${this.currentStep + 1}/${lesson.steps.length}:`, class: 'output-info' });
        lines.push({ text: `  → ${nextStep.instruction}`, class: 'output-success' });
        lines.push({ text: '' });

        return lines;
    }
}
