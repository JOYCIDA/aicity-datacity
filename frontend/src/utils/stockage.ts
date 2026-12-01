import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Jeton du compte citoyen, gardé entre deux ouvertures de l'appli.
// Téléphone : trousseau chiffré du système (Keychain, Keystore). Navigateur : stockage local.
// Rien d'autre n'est enregistré sur l'appareil : sans compte, l'appli ne garde aucune donnée.
const CLE = 'aicity-compte-jeton';
const WEB = Platform.OS === 'web';

export async function lireJetonCompte(): Promise<string | null> {
  try {
    return WEB ? localStorage.getItem(CLE) : await SecureStore.getItemAsync(CLE);
  } catch {
    return null; // stockage indisponible (navigation privée) : simplement pas de session gardée
  }
}

export async function ecrireJetonCompte(jeton: string): Promise<void> {
  try {
    if (WEB) localStorage.setItem(CLE, jeton);
    else await SecureStore.setItemAsync(CLE, jeton);
  } catch {
    // La connexion reste valable jusqu'à la fermeture de l'appli.
  }
}

export async function effacerJetonCompte(): Promise<void> {
  try {
    if (WEB) localStorage.removeItem(CLE);
    else await SecureStore.deleteItemAsync(CLE);
  } catch {
    // rien à faire
  }
}
