/**
 * .gitignore templates: a curated, trimmed set after github/gitignore (CC0-1.0), and the merge that
 * puts several together with a heading each and every repeated rule dropped.
 */

export const GITIGNORE_GROUPS = [
    'Languages',
    'Frameworks',
    'Tools',
    'Operating systems',
    'Editors',
] as const;
export type GitignoreGroup = (typeof GITIGNORE_GROUPS)[number];

export type GitignoreTemplate = { id: string; name: string; group: GitignoreGroup; rules: string };

const t = (id: string, name: string, group: GitignoreGroup, rules: string): GitignoreTemplate => ({
    id,
    name,
    group,
    rules: rules.trim(),
});

export const GITIGNORE_TEMPLATES: GitignoreTemplate[] = [
    // Languages
    t(
        'node',
        'Node',
        'Languages',
        `
# Logs
logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*

# Dependencies
node_modules/
jspm_packages/
.pnp.*
.yarn/*
!.yarn/patches
!.yarn/plugins
!.yarn/releases
!.yarn/versions

# Coverage and caches
coverage/
.nyc_output
*.tsbuildinfo
.npm
.eslintcache
.stylelintcache
.cache

# Builds
dist/
build/
out/

# Environment
.env
.env.*
!.env.example
`,
    ),
    t(
        'python',
        'Python',
        'Languages',
        `
# Byte-compiled files
__pycache__/
*.py[cod]
*$py.class

# C extensions
*.so

# Packaging
build/
dist/
*.egg-info/
*.egg
.eggs/
wheels/
sdist/

# Environments
.env
.venv
env/
venv/
ENV/

# Tests and coverage
.pytest_cache/
.tox/
.nox/
.coverage
.coverage.*
htmlcov/
.hypothesis/

# Type checkers and linters
.mypy_cache/
.pyre/
.pytype/
.ruff_cache/

# Jupyter
.ipynb_checkpoints
`,
    ),
    t(
        'go',
        'Go',
        'Languages',
        `
# Binaries
*.exe
*.exe~
*.dll
*.so
*.dylib

# Test binaries and coverage
*.test
*.out
coverage.*

# Workspace files
go.work
go.work.sum

# Environment
.env
`,
    ),
    t(
        'rust',
        'Rust',
        'Languages',
        `
# Build output
/target/
debug/

# Backup files from rustfmt
**/*.rs.bk

# Debug info on Windows
*.pdb
`,
    ),
    t(
        'java',
        'Java',
        'Languages',
        `
# Compiled classes
*.class

# Logs
*.log

# Packages
*.jar
*.war
*.nar
*.ear
*.zip
*.tar.gz
*.rar

# JVM crash logs
hs_err_pid*
replay_pid*
`,
    ),
    t(
        'kotlin',
        'Kotlin',
        'Languages',
        `
# Compiled classes
*.class

# Logs
*.log

# Packages
*.jar
*.war
*.ear

# JVM crash logs
hs_err_pid*

# Kotlin
.kotlin/
`,
    ),
    t(
        'csharp',
        'C# / .NET',
        'Languages',
        `
# Build output
[Bb]in/
[Oo]bj/
[Dd]ebug/
[Rr]elease/
x64/
x86/
[Ll]og/
[Ll]ogs/

# User files
*.user
*.suo
*.userosscache
*.sln.docstates

# Visual Studio
.vs/

# Tests
[Tt]est[Rr]esult*/
*.trx
*.coverage
*.coveragexml

# NuGet
*.nupkg
*.snupkg
**/packages/*
!**/packages/build/
`,
    ),
    t(
        'cpp',
        'C / C++',
        'Languages',
        `
# Objects
*.o
*.obj
*.ko
*.elf
*.d
*.slo
*.lo

# Precompiled headers
*.gch
*.pch

# Libraries
*.a
*.lib
*.la
*.so
*.so.*
*.dylib
*.dll

# Executables
*.exe
*.out
*.app

# Debug files
*.dSYM/
*.su
*.idb
*.pdb

# CMake
CMakeCache.txt
CMakeFiles/
cmake_install.cmake
build/
`,
    ),
    t(
        'php',
        'PHP',
        'Languages',
        `
/vendor/
composer.phar
.phpunit.result.cache
.php-cs-fixer.cache
.env
`,
    ),
    t(
        'ruby',
        'Ruby',
        'Languages',
        `
*.gem
*.rbc
/.config
/coverage/
/InstalledFiles
/pkg/
/spec/reports/
/spec/examples.txt
/test/tmp/
/test/version_tmp/
/tmp/

# Bundler
/.bundle/
/vendor/bundle
/lib/bundler/man/

# Documentation
/.yardoc/
/_yardoc/
/doc/
/rdoc/

.env
`,
    ),
    t(
        'swift',
        'Swift',
        'Languages',
        `
# Xcode
xcuserdata/
DerivedData/
*.moved-aside
*.xccheckout
*.xcscmblueprint
*.hmap
*.ipa
*.dSYM.zip
*.dSYM

# Swift Package Manager
.build/
.swiftpm/
Packages/
Package.pins

# CocoaPods and Carthage
Pods/
Carthage/Build/
`,
    ),
    t(
        'dart',
        'Dart',
        'Languages',
        `
.dart_tool/
.packages
build/
pubspec.lock
doc/api/
*.js_
*.js.deps
*.js.map
`,
    ),
    t(
        'elixir',
        'Elixir',
        'Languages',
        `
/_build/
/cover/
/deps/
/doc/
/.fetch
erl_crash.dump
*.ez
*.beam
/config/*.secret.exs
.elixir_ls/
`,
    ),
    t(
        'haskell',
        'Haskell',
        'Languages',
        `
dist
dist-*
cabal-dev
*.o
*.hi
*.hie
*.chi
*.chs.h
*.dyn_o
*.dyn_hi
.hpc
.hsenv
.cabal-sandbox/
cabal.sandbox.config
*.prof
*.aux
*.hp
*.eventlog
.stack-work/
cabal.project.local
cabal.project.local~
.HTF/
.ghc.environment.*
`,
    ),
    t(
        'r',
        'R',
        'Languages',
        `
.Rhistory
.Rapp.history
.RData
.RDataTmp
.Ruserdata
*-Ex.R
/*.tar.gz
/*.Rcheck/
.Rproj.user/
vignettes/*.html
vignettes/*.pdf
.httr-oauth
*_cache/
/cache/
*.utf8.md
*.knit.md
.Renviron
rsconnect/
`,
    ),
    t(
        'terraform',
        'Terraform',
        'Languages',
        `
# Local .terraform directories
**/.terraform/*

# State files
*.tfstate
*.tfstate.*

# Crash logs
crash.log
crash.*.log

# Variable files, which often hold secrets
*.tfvars
*.tfvars.json

# Overrides
override.tf
override.tf.json
*_override.tf
*_override.tf.json

# CLI config
.terraformrc
terraform.rc
.terraform.lock.hcl
`,
    ),
    // Frameworks
    t(
        'nextjs',
        'Next.js',
        'Frameworks',
        `
/.next/
/out/
/build
next-env.d.ts
.vercel
*.tsbuildinfo
`,
    ),
    t(
        'nuxt',
        'Nuxt',
        'Frameworks',
        `
.nuxt
.output
.data
.nitro
.cache
dist
`,
    ),
    t(
        'sveltekit',
        'SvelteKit',
        'Frameworks',
        `
.svelte-kit
/build
/package
.vercel
.netlify
.wrangler
`,
    ),
    t(
        'astro',
        'Astro',
        'Frameworks',
        `
dist/
.astro/
`,
    ),
    t(
        'angular',
        'Angular',
        'Frameworks',
        `
/dist
/tmp
/out-tsc
/bazel-out
/.angular/cache
.sass-cache/
/connect.lock
/coverage
/libpeerconnection.log
testem.log
/typings
`,
    ),
    t(
        'django',
        'Django',
        'Frameworks',
        `
*.log
*.pot
*.pyc
__pycache__/
local_settings.py
db.sqlite3
db.sqlite3-journal
media/
staticfiles/
`,
    ),
    t(
        'rails',
        'Rails',
        'Frameworks',
        `
/.bundle
/log/*
/tmp/*
!/log/.keep
!/tmp/.keep
/storage/*
!/storage/.keep
/public/assets
/public/packs
/node_modules
/config/master.key
/config/credentials/*.key
.byebug_history
`,
    ),
    t(
        'laravel',
        'Laravel',
        'Frameworks',
        `
/vendor/
/node_modules/
/public/hot
/public/storage
/storage/*.key
.env
.env.backup
.phpunit.result.cache
Homestead.json
Homestead.yaml
npm-debug.log
yarn-error.log
`,
    ),
    t(
        'flutter',
        'Flutter',
        'Frameworks',
        `
.dart_tool/
.flutter-plugins
.flutter-plugins-dependencies
.pub-cache/
.pub/
/build/
**/ios/Flutter/.last_build_id
**/android/local.properties
*.iml
`,
    ),
    t(
        'unity',
        'Unity',
        'Frameworks',
        `
/[Ll]ibrary/
/[Tt]emp/
/[Oo]bj/
/[Bb]uild/
/[Bb]uilds/
/[Ll]ogs/
/[Uu]ser[Ss]ettings/
/[Mm]emoryCaptures/
*.pidb.meta
*.pdb.meta
*.mdb.meta
*.apk
*.aab
*.unitypackage
crashlytics-build.properties
`,
    ),
    // Tools
    t(
        'gradle',
        'Gradle',
        'Tools',
        `
.gradle
**/build/
!src/**/build/
gradle-app.setting
!gradle-wrapper.jar
!gradle-wrapper.properties
.gradletasknamecache
local.properties
`,
    ),
    t(
        'maven',
        'Maven',
        'Tools',
        `
target/
pom.xml.tag
pom.xml.releaseBackup
pom.xml.versionsBackup
pom.xml.next
release.properties
dependency-reduced-pom.xml
buildNumber.properties
.mvn/timing.properties
.mvn/wrapper/maven-wrapper.jar
`,
    ),
    t(
        'docker',
        'Docker',
        'Tools',
        `
.docker/
docker-compose.override.yml
*.env.local
`,
    ),
    t(
        'android',
        'Android',
        'Tools',
        `
*.apk
*.aab
*.ap_
*.dex
*.class
bin/
gen/
out/
.gradle/
build/
local.properties
proguard/
*.log
captures/
.externalNativeBuild
.cxx/
*.jks
*.keystore
google-services.json
`,
    ),
    t(
        'xcode',
        'Xcode',
        'Tools',
        `
xcuserdata/
DerivedData/
build/
*.xcscmblueprint
*.xccheckout
*.pbxuser
!default.pbxuser
*.mode1v3
!default.mode1v3
*.mode2v3
!default.mode2v3
*.perspectivev3
!default.perspectivev3
`,
    ),
    t(
        'jupyter',
        'Jupyter',
        'Tools',
        `
.ipynb_checkpoints
*/.ipynb_checkpoints/*
profile_default/
ipython_config.py
`,
    ),
    t(
        'archives',
        'Archives',
        'Tools',
        `
*.7z
*.dmg
*.gz
*.iso
*.jar
*.rar
*.tar
*.zip
*.tgz
*.bz2
*.xz
`,
    ),
    // Operating systems
    t(
        'macos',
        'macOS',
        'Operating systems',
        `
.DS_Store
.AppleDouble
.LSOverride
Icon[\r]
._*
.DocumentRevisions-V100
.fseventsd
.Spotlight-V100
.TemporaryItems
.Trashes
.VolumeIcon.icns
.com.apple.timemachine.donotpresent
.AppleDB
.AppleDesktop
Network Trash Folder
Temporary Items
.apdisk
`,
    ),
    t(
        'windows',
        'Windows',
        'Operating systems',
        `
Thumbs.db
Thumbs.db:encryptable
ehthumbs.db
ehthumbs_vista.db
*.stackdump
[Dd]esktop.ini
$RECYCLE.BIN/
*.cab
*.msi
*.msix
*.msm
*.msp
*.lnk
`,
    ),
    t(
        'linux',
        'Linux',
        'Operating systems',
        `
*~
.fuse_hidden*
.directory
.Trash-*
.nfs*
`,
    ),
    // Editors
    t(
        'vscode',
        'VS Code',
        'Editors',
        `
.vscode/*
!.vscode/settings.json
!.vscode/tasks.json
!.vscode/launch.json
!.vscode/extensions.json
!.vscode/*.code-snippets
.history/
*.vsix
`,
    ),
    t(
        'jetbrains',
        'JetBrains IDEs',
        'Editors',
        `
.idea/
*.iml
*.ipr
*.iws
out/
.idea_modules/
`,
    ),
    t(
        'vim',
        'Vim',
        'Editors',
        `
[._]*.s[a-v][a-z]
!*.svg
[._]*.sw[a-p]
[._]s[a-rt-v][a-z]
[._]ss[a-gi-z]
[._]sw[a-p]
Session.vim
Sessionx.vim
.netrwhist
*~
tags
[._]*.un~
`,
    ),
    t(
        'emacs',
        'Emacs',
        'Editors',
        `
*~
\\#*\\#
/.emacs.desktop
/.emacs.desktop.lock
*.elc
auto-save-list
tramp
.\\#*
.projectile
.dir-locals-2.el
`,
    ),
    t(
        'sublime',
        'Sublime Text',
        'Editors',
        `
*.tmlanguage.cache
*.tmPreferences.cache
*.stTheme.cache
*.sublime-workspace
sftp-config.json
`,
    ),
    t(
        'visualstudio',
        'Visual Studio',
        'Editors',
        `
.vs/
*.suo
*.user
*.userosscache
*.sln.docstates
*.VC.db
*.VC.VC.opendb
`,
    ),
];

export const GITIGNORE_BY_ID = new Map(GITIGNORE_TEMPLATES.map((g) => [g.id, g]));

/** Unknown template ids, for an error that names them. */
export const unknownTemplates = (ids: string[]) => ids.filter((id) => !GITIGNORE_BY_ID.has(id));

/**
 * The picked templates in one .gitignore: a heading for each, and a rule another template already
 * added is left out (with its section's comment, when the comment would be left alone).
 */
export function mergeGitignore(ids: string[]): { text: string; dropped: number } {
    const seen = new Set<string>();
    let dropped = 0;
    const parts: string[] = [];
    for (const id of [...new Set(ids)]) {
        const tpl = GITIGNORE_BY_ID.get(id);
        if (!tpl) continue;
        // Sections are runs of lines between blank lines: a comment and its rules
        const sections = tpl.rules.split(/\n\s*\n/).flatMap((block) => {
            const lines = block.split('\n');
            const kept = lines.filter((line) => {
                const rule = line.trim();
                if (!rule || rule.startsWith('#')) return true;
                if (seen.has(rule)) {
                    dropped++;
                    return false;
                }
                seen.add(rule);
                return true;
            });
            return kept.some((l) => l.trim() && !l.trim().startsWith('#')) ? [kept.join('\n')] : [];
        });
        if (sections.length) parts.push(`### ${tpl.name} ###\n${sections.join('\n\n')}`);
    }
    return { text: parts.length ? `${parts.join('\n\n')}\n` : '', dropped };
}
