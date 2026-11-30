# Démo – Gestion commerciale grossiste PPN

Petite démo Next.js du cahier des charges, pour que le client teste : **produits & conditionnements, stock,
vente, facture automatique, paiements, recouvrement**. Pas de base de données : tout est dans un fichier JSON.

## Lancer

```bash
npm install
npm run dev        # http://localhost:3005
```

## Les données (JSON)

- `data/seed.json` : données de départ (7 produits, 4 clients, 3 factures).
- `data/db.json` : données « vivantes », créées automatiquement à partir du seed au premier lancement.
- Page **Données JSON** dans l'app : modifier / télécharger / réinitialiser le JSON directement.
- En ligne de commande : `npm run reset` remet la démo à zéro.

## Scénario de test conseillé

1. **Produits** → créer un produit avec 2 conditionnements (ex. Pièce coef 1, Carton coef 24) et un stock initial.
2. **Stock** → enregistrer une entrée de 2 cartons : le stock augmente de 48 unités (conversion auto).
3. **Nouvelle vente** → « Savon B » à la pièce :
   - 5 pièces → refusé (minimum 10) · 15 pièces → refusé (pas de 10) · 20 pièces → OK.
   - Demander plus que le stock → bloqué (stock négatif interdit).
   - « Client comptant » sans payer tout → bloqué (crédit = client identifié).
4. Valider → la **facture** s'ouvre (A4 ou ticket 80 mm, bouton Imprimer / PDF), le stock a baissé.
5. **Factures** → encaisser une partie : statut « Partiellement payée », puis le solde : « Payée ».
6. **Paiements** → un paiement global réparti sur plusieurs factures d'un client (bouton « Répartir auto »).
7. **Tableau de bord** → CA facturé vs encaissé, créances, alertes stock.

Le sélecteur « Utilisateur connecté » (menu à gauche) sert à la traçabilité : il apparaît dans les mouvements,
factures et paiements.

## Limites (démo)

Pas d'authentification ni de permissions réelles, pas de PostgreSQL : un fichier JSON avec un verrou en mémoire
simule les contrôles transactionnels côté serveur.
