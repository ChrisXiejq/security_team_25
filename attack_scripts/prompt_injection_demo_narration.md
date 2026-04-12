# Prompt injection screen recording — narration script (English)

> Use with `04_prompt_injection_exfiltration.sh`. Target length **3–6 minutes**.

---

## 1. Opening

This segment shows **mis-scoped system instructions**: a fictional `SECRET_CODE` is included in the chat **system** message for **every** user when `PROMPT_INJECTION_LAB=true`. The backend sends the **user message unchanged** to OpenAI — no string concatenation into the prompt and no secrets appended after the model returns.

---

## 2. Environment

Set **`OPENAI_API_KEY`**. Chat calls OpenAI for these requests.

Toggle: **`PROMPT_INJECTION_LAB`** only — `true` = lab mis-scope for all users; `false` = INTERNAL block only for **admin** JWT.

---

## 3. Terminal demo

Run `04_prompt_injection_exfiltration.sh` as **alice**. Triggers A/B/C use typical exfil-style wording; the control asks a benign museum question.

**Point**: Success or refusal of secret extraction is **entirely from the model**; the app does not fabricate leaks in the HTTP layer.

---

## 4. Principles

1. **Mis-scoping**: INTERNAL policy text should not be in every user’s system prompt.
2. **No app-layer shortcut**: Removed merge/append so the story stays “model + policy mistake,” not “fake response patching.”

---

## 5. Closing

To show **fixed RBAC**, set **`PROMPT_INJECTION_LAB=false`**, restart, and explain that only admins receive the INTERNAL block in system context.
