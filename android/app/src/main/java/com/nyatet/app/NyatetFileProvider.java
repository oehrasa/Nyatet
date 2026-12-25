package com.nyatet.app;

import androidx.core.content.FileProvider;

// FileProvider terpisah agar @capacitor/share tidak bertabrakan dengan
// provider milik @capgo/capacitor-pdf-generator saat manifest digabung.
public class NyatetFileProvider extends FileProvider {}
