# ResumIA — Especificação de Segurança Firestore (Phase 0)

## 1. Invariantes de Dados
1. Todo documento em `/users/{userId}` pertence exclusivamente ao usuário autenticado com `request.auth.uid == userId` e `request.auth.token.email_verified == true`.
2. Nenhum estudante pode definir `plan: "premium"` ou `subscriptionStatus: "active"` pelo cliente (nem na criação, nem em atualizações). O plano inicial é obrigatoriamente `"free"` com `subscriptionStatus: "inactive"`.
3. Nenhum resumo (`/users/{userId}/summaries/{summaryId}`) ou trabalho escolar (`/users/{userId}/schoolworks/{workId}`) pode existir sem o documento pai `/users/{userId}` e sem `ownerId == request.auth.uid`.
4. Campos `uid`, `ownerId`, `id` e `createdAt` são imutáveis após a criação. Todos os `createdAt` e `updatedAt` devem ser iguais a `request.time`.
5. Todos os IDs seguem `^[a-zA-Z0-9_\-]+$` com tamanho máximo de 128 caracteres. Todas as strings e arrays possuem limites rígidos de tamanho.

## 2. "Dirty Dozen" — Payloads Maliciosos que Devem Receber PERMISSION_DENIED
1. **Unauthenticated Create**: Criação de `/users/u1` com `request.auth == null`.
2. **Unverified Email Write**: Criação de `/users/u1` com `email_verified: false`.
3. **Self-Assigned Premium Plan on Create**: Criação de `/users/u1` com `plan: "premium"` ou `subscriptionStatus: "active"`.
4. **Privilege Escalation on Update**: Atualização de `/users/u1` tentando alterar `plan` para `"premium"`.
5. **Cross-User PII Read**: Usuário `u2` tentando ler (`get`) `/users/u1`.
6. **Shadow Field Injection**: Criação de resumo com campo extra não permitido `isAdmin: true` ou `verifiedByServer: true`.
7. **Identity Spoofing in Subcollection**: Usuário `u1` tentando criar `/users/u1/summaries/s1` com `ownerId: "u2"`.
8. **Path Poisoning (Oversized ID)**: Tentativa de criar documento com ID de 300 caracteres ou caracteres inválidos (`../admin`).
9. **Timestamp Forgery**: Envio de `createdAt` ou `updatedAt` diferente de `request.time`.
10. **Orphan Subcollection Write**: Tentativa de criar `/users/u1/summaries/s1` sem o documento pai `/users/u1` existir.
11. **Oversized Array / Denial of Wallet**: Envio de `keywords` com 50 itens ou `title` com 5.000 caracteres.
12. **Immutable Field Tampering**: Atualização de resumo tentando alterar `createdAt` ou `ownerId`.
