# Publish ExpenseIQ

The project runs locally before publication. The public URL is assigned by Streamlit after deployment and a subdomain is subject to availability.

## 1. Create the repository

1. Sign in to [GitHub](https://github.com/new) and create an empty repository named **expenseiq**. Leave README, license and .gitignore unchecked because the folder already contains project files. Choose visibility according to your portfolio needs.
2. Extract the ZIP. In VS Code open the directory containing `streamlit_app.py`, `dist`, `requirements.txt` and `package.json`. Open **Terminal → New Terminal**.
3. Run the following in PowerShell. Replace YOUR_USERNAME with your GitHub login. If Git asks for your name and email, configure them using your GitHub identity and retry the commit.

```powershell
git init -b main
git add .
git status --short
```

Check that `dist/`, `.streamlit/config.toml` and `.streamlit/secrets.example.toml` appear. The real secrets file, `.env`, `.venv`, private invoices and `node_modules` must stay out of the commit. Review your changes before pushing.

```powershell
git commit -m "Build ExpenseIQ invoice review and spending dashboard"
git remote add origin https://github.com/YOUR_USERNAME/expenseiq.git
git push -u origin main
```

Complete browser sign-in if prompted. Refresh the repository and check that `streamlit_app.py` appears at its root. Avoid uploading the ZIP as a single file. If your repository already contains commits, clone it first and copy the extracted project files into that working tree. Retain its history.

## 2. Deploy on Streamlit Community Cloud

1. Go to [share.streamlit.io](https://share.streamlit.io/) and sign in with the account connected to the repository. Authorize access to that repository if requested.
2. Choose **Create app**, then the option for an existing app. Use these settings.

| Setting | Value |
| --- | --- |
| Repository | YOUR_USERNAME/expenseiq |
| Branch | main |
| Main file path | streamlit_app.py |
| Python | 3.12 under Advanced settings |
| App URL | Any available name, such as expenseiq-yourusername |

3. For a visitor-only demo leave **Secrets** empty. For the owner features, enter the three settings from [the setup instructions](../README.md#enable-postgresql-and-groq) as top-level TOML values. The database must be reachable from Streamlit Cloud. A database on your laptop at localhost cannot be reached from the cloud.
4. Click **Save**, then **Deploy**. The Python packages install from `requirements.txt`. System packages install from `packages.txt`. The included `dist/` folder allows startup without npm or a separate backend host.
5. When the dashboard loads, copy the actual app URL. Use that verified URL for the Live Demo link on your résumé.

## 3. Verify the deployment

- In a private browser window save the sample PDF. Check for a pending, over-limit Food invoice. Open a second independent browser session and confirm the first visitor's new record is absent.
- Sign in from the workspace button in your own browser. Check the PostgreSQL label. Test a synthetic invoice with Groq selected, verify the extracted draft, and save. Sign out. The guest should not see the owner's invoice. Sign back in and confirm it persists.
- If a provider declines the request, test local extraction separately. Inspect the cloud logs and verify the secret names. Avoid logging secret values or uploading a production document for debugging.

## 4. Update the app

When changing `server/`, `web/` or the bundled sample, run `npm ci` if needed, `npm test` and `npm run build`. Include the rebuilt `dist/` files and any changed sources in the commit. Push to `main`. Review the deployment log after changes. Restart the app after changing server secrets. Visitor data is temporary.

## Reference

- [Streamlit deployment guide](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/deploy)
- [Cloud dependencies](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/app-dependencies)
- [Groq vision documentation](https://console.groq.com/docs/vision)
- [Groq account limits](https://console.groq.com/docs/rate-limits)

