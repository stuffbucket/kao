# Kao

A macOS menubar app.

## Installation

### Download

Grab the latest `.dmg` or `.pkg` from [Releases](https://github.com/stuffbucket/kao/releases), open the DMG and drag to `/Applications`, or run the pkg installer.

### Build from source

```
git clone https://github.com/stuffbucket/kao.git
cd kao
make install
```

## Usage

Kao lives in your menubar. Click the `顔` icon to see the menu, then select **About Kao** to open the about dialog.

## Build targets

```
make help
```

| Target      | Description                              |
|-------------|------------------------------------------|
| `build`     | Build the macOS app (ad-hoc signed)      |
| `sign`      | Build with Developer ID signing          |
| `dmg`       | Build signed DMG (uses create-dmg)       |
| `pkg`       | Build signed pkg installer               |
| `install`   | Build and install to /Applications       |
| `uninstall` | Remove from /Applications                |
| `release`   | Push a git tag to trigger CI release     |
| `clean`     | Clean build artifacts                    |

## Requirements

- macOS 12.0 (Monterey) or later

## License

MIT
