# Makes the app ask for the microphone (the headset's own permission prompt) as soon as it opens, then starts the game.
# Patches the LauncherActivity that Bubblewrap generates. Keeps a .orig copy so the build can fall back to it.
import glob, re, sys, shutil
fs = [f for f in glob.glob('app/src/main/java/**/LauncherActivity.java', recursive=True)]
if not fs: print('no LauncherActivity found'); sys.exit(0)
f = fs[0]; s = open(f).read(); print('patching', f); print(s)
if 'RECORD_AUDIO' in s: print('already patched'); sys.exit(0)
shutil.copy(f, f + '.orig')
code = '''
    // voice chat: ask for the microphone before the game opens (the game starts either way)
    private static final int MIC_REQ = 4207;
    private boolean micAsked = false;

    private boolean micGranted() {
        return android.os.Build.VERSION.SDK_INT < 23
            || checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    @Override
    protected boolean shouldLaunchImmediately() {
        return micGranted();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == MIC_REQ) launchTwa();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (!micAsked && !micGranted()) {
            micAsked = true;
            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, MIC_REQ);
        }
    }
'''
i = s.rindex('}')
s = s[:i] + code + s[i:]
open(f, 'w').write(s); print('patched ok')
