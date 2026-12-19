import { Alert, Platform } from 'react-native';

/**
 * Dialog konfirmasi yang juga berjalan di web.
 *
 * Alert.alert dengan tombol tidak berfungsi di react-native-web, sehingga di
 * web dipakai window.confirm bawaan browser.
 */
export function konfirmasi(
  judul: string,
  pesan: string,
  opsi: { teksYa?: string; berbahaya?: boolean } = {},
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(`${judul}\n\n${pesan}`) ?? false);
  }
  return new Promise((selesai) => {
    Alert.alert(
      judul,
      pesan,
      [
        { text: 'Batal', style: 'cancel', onPress: () => selesai(false) },
        {
          text: opsi.teksYa ?? 'Ya',
          style: opsi.berbahaya ? 'destructive' : 'default',
          onPress: () => selesai(true),
        },
      ],
      { cancelable: true, onDismiss: () => selesai(false) },
    );
  });
}

export function beritahu(judul: string, pesan: string): void {
  if (Platform.OS === 'web') {
    globalThis.alert?.(`${judul}\n\n${pesan}`);
    return;
  }
  Alert.alert(judul, pesan);
}
