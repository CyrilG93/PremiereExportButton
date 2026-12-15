# Export Button for Adobe Premiere Pro

A powerful CEP extension for quick, customizable exports via Adobe Media Encoder.

![Premiere Pro](https://img.shields.io/badge/Premiere%20Pro-25.5%2B-9999FF)
![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-lightgrey)
![License](https://img.shields.io/badge/License-Proprietary-red)

## Features

- **One-click export** - Export the active sequence via Adobe Media Encoder
- **Instant visual feedback** - The export button briefly turns green when the export starts, or red if it cannot start
- **Responsive compact panel** - The export button fills the available space while its secondary control stays aligned
- **Batch export** - Select multiple sequences in the Project panel and export them all
- **Smart detection** - Automatically uses batch mode when sequences are selected
- **Customizable naming** - Full control over filename with tokens
- **In/Out export** - Option to export only the marked range
- **Folder depth** - Choose how far up from the project to create the export folder
- **Fixed folder** - Export to a specific folder when needed
- **Dual presets** - Separate presets for Video+Audio and Audio-only sequences
- **SpellBook support** - Trigger AME or Premiere exports from SpellBook shortcuts and control surfaces
- **Adaptive panel** - Button and checkbox resize together; narrow panels place the checkbox below the button
- **Premiere Theme Support** - The panel follows Premiere Pro's light and dark interface colors
- **Cross-platform** - Works on both macOS and Windows

## Interface

- **Export Button** (large square) - Exports sequences
- **Checkbox** - Enable to export to Fixed Folder instead of project folder
- **Settings** Configure all export options
- **Debug Panel** - Shows detailed logs for troubleshooting

---

## Advanced Export

**Shift-click the export button** to split the active timeline into files. Hold Shift before pressing the button. If Premiere keeps the dialog in the background, the panel automatically tries to bring it forward once. A normal click keeps its usual behavior.

1. Choose a **reference video track**. It determines where files start and end. The export includes all visible layers, effects and the active audio mix, according to your video preset.
2. Choose **Individual Clips** for one file per clip, or **Clip Groups** to combine touching clips. For example, four clips with only the middle two touching produce four individual files or three groups.
3. Check the preview and file count. **Minimum gap** defaults to one empty frame. Shorter gaps than the threshold stay in the rendered group.
4. Choose a filename, preset and destination. By default, numbering starts at `001`. You can create a sequence subfolder and remember your choices for future batches.

Use the **File naming** buttons to insert tokens at the cursor. **Clip / group** (`{N}`, `{NN}`, `{NNN}`) numbers the files in timeline order, starting at 1, 01 or 001. **Version** (`{V}`, `{VV}`, `{VVV}`) picks the first free number for each file in the destination. Existing Advanced patterns keep their numbering automatically.

For example, `{SEQ}_Video_{N}_V{V}` creates `Test_Video_1_V1` and `Test_Video_2_V1`. Once those files exist, exporting again creates `Test_Video_1_V2` and `Test_Video_2_V2`. Wait for Media Encoder to write the files before submitting the same batch again.

You can also insert the first clip name with `{CLIP}`, the date with `{DATE}` or the time with `{TIME}`. The preset supplies the extension. Without a version token, repeated names get a suffix such as `_V2`.

Enable **Close after successful export or queue submission** to dismiss the dialog once Media Encoder accepts the whole batch or Premiere Direct finishes rendering. Errors keep the dialog open.

If a batch fails, the dialog identifies the operation and, during export, the file concerned. If files were already queued, check Media Encoder before retrying to avoid duplicates.

The dialog uses your usual export engine and starts with your video preset and destination. The ranges replace the usual In/Out setting for this batch. The extension works on a temporary sequence copy to preserve your original marks. Premiere may mark the project as modified. With Media Encoder, check the queue for rendering progress. Press **Esc** to close the dialog before starting.

## Settings

### Presets
| Setting | Description |
|---------|-------------|
| **Video + Audio Preset** | Path to .epr preset for video exports |
| **Audio Only Preset** | Path to .epr preset for audio-only exports |

**System Presets Location:**
| Platform | Path |
|----------|------|
| **macOS** | `/Applications/Adobe Media Encoder 2025/Adobe Media Encoder 2025.app/Contents/MediaIO/systempresets/` |
| **Windows** | `C:\Program Files\Adobe\Adobe Media Encoder 2025\MediaIO\systempresets\` |

**Custom Presets Location:**
| Platform | Path |
|----------|------|
| **macOS** | `~/Documents/Adobe/Adobe Media Encoder/2025/Presets/` |
| **Windows** | `C:\Users\<username>\Documents\Adobe\Adobe Media Encoder\2025\Presets\` |

### File Naming
| Setting | Description |
|---------|-------------|
| **Naming Pattern** | Full filename pattern with tokens (default: `{SEQ}_V{V}`) |

**Available Tokens:**
| Token | Example (Sequence: "MyEdit", Version: 3) |
|-------|------------------------------------------|
| `{SEQ}` | MyEdit |
| `{V}` | 3 |
| `{VV}` | 03 (zero-padded to 2 digits) |
| `{VVV}` | 003 (zero-padded to 3 digits) |
| `{DATE}` | 2026-01-09 |
| `{TIME}` | 16-15 |

**Pattern Examples:**
```
{SEQ}_V{V}        → MyEdit_V1.mp4
{SEQ}_V{VV}       → MyEdit_V01.mp4
{DATE}_{SEQ}      → 2026-01-09_MyEdit.mp4
{SEQ}_{DATE}_V{V} → MyEdit_2026-01-09_V1.mp4
```

### Export Options
| Setting | Description |
|---------|-------------|
| **Export In/Out range only** | Export only between In and Out points |
| **Export directly in Premiere** | Render directly in Premiere Pro instead of sending to Media Encoder |

#### Direct Premiere Export

When enabled, the sequence renders directly within Premiere Pro using `exportAsMediaDirect()` instead of being sent to Adobe Media Encoder.

**Benefits:**
- Faster for single exports (no AME queue)
- No need to have Media Encoder running

**Limitations:**
- ⚠️ **Not compatible with batch export** - Only the active timeline is exported
- Extension detection is based on preset name (see below)

**Preset Extension Detection:**

Since Premiere's direct export doesn't auto-detect the file format from presets, the extension is inferred from the preset name:

| Preset Name Contains | Extension |
|---------------------|-----------|
| H.264, H264, HEVC, H.265, YouTube, Vimeo, Facebook, Twitter | `.mp4` |
| ProRes, QuickTime, Apple | `.mov` |
| DNxHD, DNxHR, MXF | `.mxf` |
| AVI | `.avi` |
| WebM, VP9, VP8 | `.webm` |
| WAV, Wave | `.wav` |
| AIFF | `.aiff` |
| MP3 | `.mp3` |
| AAC | `.aac` |
| *(fallback)* | `.mp4` (video) or `.wav` (audio) |

> **Note:** If your preset name doesn't match any pattern, rename it to include the format (e.g., "My Preset ProRes.epr").

### Folders
| Setting | Description |
|---------|-------------|
| **Export Folder Name** | Name of the export folder (default: `EXPORTS`) |
| **Folder Depth** | How many folders to go up from the project file |
| **Fixed Folder** | Absolute path when checkbox is enabled (leave empty for Downloads) |

---

## Folder Depth Explained

The **Folder Depth** setting controls where the export folder is created relative to your project file:

```
Project: /Movies/Client/PROJET/project.prproj

Depth 0 → /Movies/Client/PROJET/EXPORTS/     (beside project)
Depth 1 → /Movies/Client/EXPORTS/            (one folder up)
Depth 2 → /Movies/EXPORTS/                   (two folders up)
```

**Typical workflow structure:**
```
00 00 PROJECT_NAME/
├── EXPORTS/          ← Created with Depth 1
└── PROJET/
    └── Project.prproj
```

---

## How It Works

### Single Export
1. Open a sequence in the timeline
2. Click the export button
3. The active sequence is exported with automatic versioning

### Batch Export
1. In the **Project panel**, select multiple sequences (Cmd/Ctrl+click)
2. Click the export button
3. All selected sequences are queued and exported together

### SpellBook
Install the official SpellBook app and extension from Knights of the Editing Table. Export Button registers four commands in the **Export Button** group:

- **Export AME Video+Audio**
- **Export AME Audio Only**
- **Export Premiere Video+Audio**
- **Export Premiere Audio Only**

These commands use the same naming, folder, versioning, preset, and In/Out settings as the panel. The AME/Premiere mode and Video+Audio/Audio-only preset are forced by the command you choose.

---

## Installation

Quit Premiere Pro and extract the ZIP into its own folder before running the installer.

### macOS
Open Terminal.

**Easiest method (recommended):** drag and drop `install_mac.sh` into the Terminal window, then press Enter.

**Manual method (command line):**
```bash
cd /path/to/PremiereExportButton
chmod +x install_mac.sh
./install_mac.sh
```

### Windows
Double-click `install_windows.bat`

---

## Requirements

- Adobe Premiere Pro 25.5 or later
- Adobe Media Encoder (same version)

---

## Troubleshooting

The built-in debug panel shows detailed logs. Common issues:

| Issue | Solution |
|-------|----------|
| **Preset not found** | Check the preset path in Settings. On macOS, also allow Premiere Pro and Adobe Media Encoder to access Documents if your presets are stored there |
| **AME not available** | Ensure Adobe Media Encoder is installed |
| **Unknown exception** | Usually a path issue on Windows - check debug log |
| **No active sequence** | Open a sequence in the timeline or select in Project panel |

---

## Author

**CyrilG93** - [@CyrilG93](https://github.com/CyrilG93)

## Licence

Copyright © 2026 CyrilPlugin. All rights reserved.

Starting with development version 1.3.1, new original contributions are covered
by the CyrilPlugin proprietary licence. Authorised personal and commercial use
is permitted; redistribution, resale and distribution of renamed copies require
written permission, subject to mandatory legal rights and existing permissions.
Earlier MIT permissions and third-party licences remain unaffected.
See [LICENSE.txt](LICENSE.txt) for the English/French terms and
[historical licensing](licenses/LEGACY-LICENSING.txt) for the transition details.

## Changelog

### v1.4.0 (2026-12-15)
- **Shift-click Export** to open Advanced Export. A normal click still runs your usual export.
- Export individual clips or groups separated by gaps. Choose a reference track, adjust the minimum gap and preview the file count. Each file includes the visible layers and audio mix from the timeline.
- Number clips and file versions separately. For example, `{SEQ}_Video_{N}_V{V}` produces `Test_Video_1_V1` and `Test_Video_2_V1`.
- Remember your settings and optionally close the dialog after all files are queued in Media Encoder or rendered in Premiere.
- Improved Shift-click handling and support for Windows preset and destination paths.

### v1.3.0 (2026-08-15)
- **SpellBook**: Added four commands to trigger AME or direct Premiere exports from shortcuts and control surfaces
- **UI**: Refined the compact panel so the export button and fixed-folder control remain usable in very narrow or portrait docks
- **Feedback**: The export button now uses its configured color for immediate success and error feedback

### v1.2.0 (2026-03-30)
- **UI**: Added a fully responsive panel with square, horizontal, and vertical button layouts depending on the available space
- **UI**: Compact layouts now hide secondary controls so the main export button and download checkbox stay usable in very small panels
- **UI**: Portrait mode was refined to trigger reliably again and keep a slim vertical button usable in narrow docked panels

### v1.1.2 (2026-03-26)
- **Fix**: Export filenames now keep dots inside the sequence name by always sending Adobe a full filename with the real extension
- Example: `03 26 Aspire 4.0_Andreas` now exports as `03 26 Aspire 4.0_Andreas_V1`

### v1.1.1 (2026-02-09)
- **Fix**: Export now targets only the open timeline unless multiple sequences are selected
- Previously, having a single sequence selected in the project panel would export that sequence instead of the open timeline

### v1.1.0
- Added update notification banner
- Improved settings persistence
- Debug log hidden by default

### v1.0.10
- Fixed batch export on Windows
- Improved path normalization

### v1.0.9
- Fixed Premiere Direct export on macOS
- Improved error handling

### v1.0.8
- Added custom naming patterns with tokens
- Added date/time tokens support

### v1.0.7
- Added In/Out range export option
- Added folder depth setting

### v1.0.6
- Fixed direct export path issues
- Improved preset detection

### v1.0.5
- Added Premiere Direct export mode
- Added fixed folder option

### v1.0.4
- Added batch export for multiple sequences
- Improved Windows compatibility

### v1.0.2
- Added audio-only preset support
- Auto-detection of video/audio sequences

### v1.0.0
- Initial release
- Basic export functionality via AME
