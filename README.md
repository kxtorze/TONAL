<a href="https://kxtorze.github.io/TONAL/"><picture><source media="(prefers-color-scheme: dark)" srcset="images/tonal-dark.webp"><img src="images/tonal-light.webp" alt="TONAL: key, chords and vocals"></picture></a>

<p align="center"><a href="https://github.com/kxtorze/TONAL/releases/latest"><img src="images/windows.svg" height="52" alt="Download TONAL for Windows"></a> &nbsp; <a href="https://kxtorze.github.io/TONAL/index.html#mac"><img src="images/mac.svg" height="52" alt="TONAL for Mac, beta"></a> &nbsp; <a href="https://github.com/kxtorze/TONAL/releases/latest"><img src="images/linux.svg" height="52" alt="TONAL for Linux, beta"></a></p>
<p align="center">Windows 10 / 11 · macOS · Linux · Standalone · VST® 3 · Audio Unit · CLAP<br><a href="https://kxtorze.github.io/TONAL/">Website</a> &nbsp; · &nbsp; <a href="https://github.com/kxtorze/TONAL/releases/latest">Release notes</a> &nbsp; · &nbsp; <a href="#installation">Installation</a> &nbsp; · &nbsp; <a href="#ru">На русском</a></p>

Seven free tools: an app that finds the key and BPM of your files, and six plug-ins for the vocal and the mix. The plug-ins pass the key and the chords of the song to each other. No sign-up, everything runs on your computer.

## TONAL

Drop in a folder of tracks to see keys, Camelot codes and BPM in one table. Check the beat grid against the waveform, listen, then write the key and BPM into file names or tags.

<picture><source media="(prefers-color-scheme: dark)" srcset="images/app-dark.webp"><img src="images/app-light.webp" alt="TONAL app with waveform and table"></picture>

## Plug-ins

<table>
<tr><td width="50%" valign="top"><h3>TONAL Key</h3>Put it on the beat and play the project. In 15-20 seconds it names the key, remembers the chords and sends both to the other plug-ins.<br><br><picture><source media="(prefers-color-scheme: dark)" srcset="images/key-dark.webp"><img src="images/key-light.webp" alt="TONAL Key"></picture></td>
<td width="50%" valign="top"><h3>TONAL Tune</h3>Put it on the vocal. The voice is pulled to the notes of the key or to the chords of the song, from gentle to robot, while you record.<br><br><picture><source media="(prefers-color-scheme: dark)" srcset="images/tune-dark.webp"><img src="images/tune-light.webp" alt="TONAL Tune"></picture></td></tr>
<tr><td width="50%" valign="top"><h3>TONAL Strip</h3>The whole vocal chain in one window: preamp, tuning, de-esser, equaliser, compressor, limiter and level. Drag the blocks into the order you want.<br><br><picture><source media="(prefers-color-scheme: dark)" srcset="images/strip-dark.webp"><img src="images/strip-light.webp" alt="TONAL Strip"></picture></td>
<td width="50%" valign="top"><h3>TONAL Drive</h3>Distortion that knows the notes of your song: the overtones it adds fit the chord.<br><br><picture><source media="(prefers-color-scheme: dark)" srcset="images/drive-dark.webp"><img src="images/drive-light.webp" alt="TONAL Drive"></picture></td></tr>
</table>

### TONAL Chords

Load a finished song. It finds the bars and the chords, makes a loop of 2, 4 or 8 bars and gives it to you as MIDI. Also works as a separate app.

<picture><source media="(prefers-color-scheme: dark)" srcset="images/chords-dark.webp"><img src="images/chords-light.webp" alt="TONAL Chords"></picture>

### TONAL Master

The last equaliser on the mix. Hear any frequency on its own, edit mono and stereo apart and compare with a reference track.

<picture><source media="(prefers-color-scheme: dark)" srcset="images/master-dark.webp"><img src="images/master-light.webp" alt="TONAL Master"></picture>

Every tool has two skins: light Ivory and dark Matrix. English, Russian, German and Chinese.

## Installation

**Windows 10 / 11**

1. Download `TONAL_<version>_windows_x64.exe` from the [latest release](https://github.com/kxtorze/TONAL/releases/latest) and press Install. The apps, plug-ins and formats can also be chosen one by one. The files with a name in them, such as `TONAL_Key_…`, install only that plug-in.
2. The plug-ins need a 64-bit DAW with VST3 or CLAP and Microsoft Edge WebView2 Runtime. Rescan the plug-ins in the DAW if they do not appear.

**Mac, beta**

1. Download `TONAL_<version>_macos.pkg` from the [latest release](https://github.com/kxtorze/TONAL/releases/latest). One file for Apple processors and Intel, macOS Catalina 10.15 or newer.
2. TONAL has no Apple signature yet, so allow the file once: System Settings, Privacy & Security, Open Anyway. Before macOS 15: right-click the file, then Open.
3. The plug-ins come as Audio Unit (Logic, GarageBand), VST3 and CLAP. Checked on macOS 15, not tried on older systems yet.

**Linux, beta**

1. Download `TONAL_<version>_linux_x64.tar.gz` from the [latest release](https://github.com/kxtorze/TONAL/releases/latest) and unpack it.
2. Run `./install.sh` in its folder. Everything goes into your home folder.
3. Needs Ubuntu 22.04, Debian 12, Fedora 36 or newer, WebKitGTK and the GStreamer plug-ins. The installer says how to get what is missing.

Press **F1** in any tool for the guide.

<a id="ru"></a>
## На русском

Семь бесплатных инструментов: приложение, которое находит тональность и BPM ваших файлов, и шесть плагинов для голоса и микса. Плагины передают друг другу тональность и аккорды песни. Без регистрации, всё работает на вашем компьютере. [Сайт на русском](https://kxtorze.github.io/TONAL/?lang=ru)

- **TONAL**: тональность, Camelot и BPM всей папки в одной таблице, прослушивание, запись в имена файлов и теги.
- **TONAL Key**: поставьте на бит и включите проект. За 15-20 секунд назовёт тональность, запомнит аккорды и отправит их в остальные плагины.
- **TONAL Tune**: поставьте на вокал. Голос подтягивается к нотам тональности или к аккордам песни прямо во время записи.
- **TONAL Strip**: вся цепочка на голос в одном окне: преамп, питч, деэссер, эквалайзер, компрессор, лимитер и уровень. Блоки можно менять местами.
- **TONAL Drive**: перегруз, который знает ноты песни. Его обертоны ложатся в аккорд.
- **TONAL Chords**: загрузите готовую песню и получите её аккорды лупом на 2, 4 или 8 тактов в MIDI. Работает и как отдельное приложение.
- **TONAL Master**: последний эквалайзер на миксе. Любую частоту можно слышать отдельно, моно и стерео правятся порознь, рядом эталонный трек.

**Windows 10 / 11:** [скачайте установщик](https://github.com/kxtorze/TONAL/releases/latest) `TONAL_<версия>_windows_x64.exe` и нажмите «Установить». Приложения, плагины и форматы можно выбрать и по одному. Файлы с именем плагина ставят только его.

**Mac, бета:** [скачайте установщик](https://github.com/kxtorze/TONAL/releases/latest) `TONAL_<версия>_macos.pkg`, один для процессоров Apple и Intel, macOS Catalina 10.15 или новее. У TONAL пока нет подписи Apple, поэтому файл нужно один раз разрешить: «Системные настройки», «Конфиденциальность и безопасность», «Всё равно открыть». До macOS 15: правая кнопка на файле, «Открыть». Проверено на macOS 15, на более старых системах ещё не пробовали.

**Linux, бета:** [скачайте архив](https://github.com/kxtorze/TONAL/releases/latest), распакуйте и выполните `./install.sh`. Нужны Ubuntu 22.04, Debian 12, Fedora 36 или новее.

**F1** открывает руководство.

---

<img src="vst-compatible.svg" width="88" alt="VST Compatible">

TONAL is distributed as a closed-source application. Third-party notices and applicable library sources are included in the installed Licenses folder. VST is a registered trademark of Steinberg Media Technologies GmbH. Mac, macOS, Logic and GarageBand are trademarks of Apple Inc.
