# Text tools: definition of done

A Text tool is done only when `pnpm test:text` passes for it. Nobody reports a tool as working from reading code or from one manual try.

The test drives Microsoft Edge through Playwright with a fresh profile, so it never touches your own browser data. It runs every check below for each of the 70 Text tools and reports each failure on its own.

## Every tool

1. **Starts empty.** On a first visit there is no sample input, result, file or history.
2. **Works on its page.** Typing its example input gives its documented result, with no error and no endless progress.
3. **Download.** Every format in the Download menu gives a file that opens. Text formats contain the result. PDF, Word and PNG files start with the right file signature. No format opens the print dialog instead of a file.
4. **Save and My library.** Save adds an item to My library, and opening that item brings back the same result.
5. **Share link.** Create link gives a link that shows the same result in a new browser. Stop link ends it.
6. **Share with a password.** The link asks for the password, refuses a wrong one, and shows the result after the right one.
7. **Email.** Send opens an email whose body contains the result.
8. **Work with AI.** ChatGPT, Claude and Gemini each open with the prompt and the result.
9. **AI workspace.** Asking the AI workspace to use the tool on the same input gives the same result.
10. **Right-click on the result.** Copy and Send to another tool carry the result.

## Tools with secrets (Encrypt text, Decrypt text)

- Save, Share, Email and Work with AI never carry the password or the decrypted text. The share dialog says why.

## Tools with an on-device model (Translator, the three meaning tools)

- The first run asks before downloading, names the model and its size, and fetches nothing until you agree.
- After the download, Settings → AI models lists the model with its real size, and the storage total goes up.
- Removing the model there deletes it from the device, lowers the total, and the next run asks again.

## Local-file tools (PDF to text, Image to ASCII art, LaTeX editor)

- They have no Library, Share or REST payload (AGENTS.md). They must work on their page with a real file, offer every download, and show the real file's name and size.
