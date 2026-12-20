# Initialize Environment

## Introduction

The workshop image already ran the one-time Oracle setup: it created the `AGENT` user and grants, loaded the `ALL_MINILM_L12_V2` embedder and `RERANKER_ONNX` reranker, seeded the `FINANCE` schema and its duality views, populated the skillbox from `oracle/skills`, and created the Oracle Text index on the OAMP memory table. The systemd services start these components at boot.

In this lab you verify the services, set an OCI Generative AI API key if one is not configured yet, open JupyterLab, and confirm the chat UI is reachable.

Estimated Time: 10 minutes

### Objectives

In this lab, you will:

* Check Oracle, backend, frontend, and JupyterLab with `fda-status`
* Configure an OCI Generative AI API key with `fda-set-llm-key` when needed
* Open `notebook_student.ipynb` in JupyterLab and select the workshop Python kernel
* Confirm the chat UI at `http://localhost:3000` is available

### Prerequisites

This lab assumes you have:

* Access to the noVNC remote desktop, either from a LiveLabs sandbox or from the deployed stack (`remote_desktop` output)
* A terminal window on the noVNC desktop
* Optionally, an OCI Generative AI API key

## Task 1: Check the workshop services

The image provides five systemd services and three helper commands. The services are:

| Service | What it runs |
| --- | --- |
| `fda-oracle` | Oracle AI Database 26ai Free container `oracle-free` on `localhost:1521/FREEPDB1` |
| `fda-backend` | Flask + Socket.IO agent API on `http://localhost:8000` |
| `fda-frontend` | React chat UI on `http://localhost:3000` |
| `fda-jupyter` | JupyterLab on `http://localhost:8888/lab` with root `/home/oracle/financial-data-agent/workshop` |
| `fda-firstboot` | One-shot first-boot metadata reader that writes `/home/oracle/financial-data-agent/app/.env` |

The helper commands are `fda-status`, `fda-set-llm-key`, and `fda-restart`.

1. Open a terminal on the desktop and run `fda-status`.

    ```
    <copy>
    fda-status
    </copy>
    ```

    `fda-status` prints the state of the database, backend, frontend, and JupyterLab, and reports whether an LLM key is configured. All four services should be running. The database should accept connections on `localhost:1521/FREEPDB1`.

2. Check the backend health endpoint.

    ```
    <copy>
    curl -s http://localhost:8000/api/health
    </copy>
    ```

3. If a service is not running, see **Troubleshooting** below and run `fda-restart`.

## Task 2: Configure the OCI Generative AI key if needed

On first boot, `fda-firstboot` reads instance metadata keys `oci_genai_api_key`, `oci_genai_endpoint`, `llm_model`, and `tavily_api_key`, and writes them to `/home/oracle/financial-data-agent/app/.env`. In a LiveLabs sandbox the OCI Generative AI key may already be injected this way; `fda-status` tells you whether a key is configured.

The LLM uses OCI Generative AI through its OpenAI-compatible endpoint. Defaults are model `xai.grok-4.3` and endpoint `https://inference.generativeai.us-phoenix-1.oci.oraclecloud.com`.

1. If `fda-status` reports that an LLM key is configured, skip this task and continue with Task 3.

2. If no key is configured and you have an OCI Generative AI API key, run `fda-set-llm-key`.

    ```
    <copy>
    fda-set-llm-key
    </copy>
    ```

    The command prompts for your OCI Generative AI API key and an optional endpoint. Press Enter to keep the default endpoint `https://inference.generativeai.us-phoenix-1.oci.oraclecloud.com`, or enter the endpoint for your region. It writes `/home/oracle/financial-data-agent/app/.env` and restarts `fda-backend` and `fda-jupyter`.

3. Wait for the restart to finish, then run `fda-status` again and confirm the LLM key is reported as configured. If JupyterLab was already open in a browser tab, reload it after the restart.

4. If you do not have an OCI Generative AI API key, continue without one. Every step in the workshop except the chat/LLM cells works without a key. You can add a key later with `fda-set-llm-key` and restart the notebook kernel.

## Task 3: Open JupyterLab and select the notebook kernel

The JupyterLab service runs without a token and uses `/home/oracle/financial-data-agent/workshop` as its root directory. The notebook files `notebook_student.ipynb`, `notebook_complete.ipynb`, and `notebook_complete_with_setup_code.ipynb` are directly in that folder.

1. On the noVNC desktop, switch to the Chrome tab already open on `http://localhost:8888/lab/tree/notebook_student.ipynb`. If you need to open it again, browse to `http://localhost:8888/lab` and open `notebook_student.ipynb`, or go directly to:

    ```
    <copy>
    http://localhost:8888/lab/tree/notebook_student.ipynb
    </copy>
    ```

2. If JupyterLab asks you to select a kernel, choose the workshop Python kernel backed by `/home/oracle/financial-data-agent/.venv` (Python 3.11). Do not choose a system Python kernel.

3. Confirm the kernel name is shown in the upper-right corner of the notebook. You can also switch kernels later from the kernel picker.

4. If the notebook is open before `fda-jupyter` restarts, reload the browser tab, wait for the kernel to reconnect, and select the workshop kernel again.

## Task 4: Confirm the chat UI is available

1. Switch to the second Chrome tab already open on `http://localhost:3000`. If you need to open it, browse to:

    ```
    <copy>
    http://localhost:3000
    </copy>
    ```

2. Confirm the page shows the **Meridian Bank Data Agent** chat interface with a connection status and a chat input. The React frontend talks to the Flask backend on `http://localhost:8000`, which uses the same Oracle database and OAMP store as the notebook.

3. Leave the chat UI tab open. You will use it after completing the notebook labs in **Run the Meridian Bank Chat App**.

## Troubleshooting

Use these commands when a service is not running or a page does not load:

1. Check all workshop services.

    ```
    <copy>
    systemctl status fda-oracle fda-backend fda-frontend fda-jupyter fda-firstboot --no-pager
    </copy>
    ```

    `fda-oracle` and `fda-firstboot` are one-shot services, so they show **active (exited)**. The other three show **active (running)**.

2. Check the backend service and its recent logs.

    ```
    <copy>
    systemctl status fda-backend --no-pager
    journalctl -u fda-backend -n 100 --no-pager
    </copy>
    ```

    Read the last error lines in the backend log. If the backend is failing, fix the reported cause (for example, set the LLM key with `fda-set-llm-key`) and restart the workshop services.

3. Restart all workshop services in order.

    ```
    <copy>
    fda-restart
    </copy>
    ```

    `fda-restart` restarts the fda services in order. Wait for the command to finish, run `fda-status`, reload JupyterLab and the chat UI tabs, and if the notebook kernel stopped, select the workshop kernel again and re-run the notebook from Part 1.

4. If the chat UI shows a connection error after the backend restarts, reload `http://localhost:3000`. If JupyterLab shows a kernel error after `fda-jupyter` restarts, use **Kernel > Restart Kernel** in the notebook and re-run from Part 1.

## Learn More

* [Oracle AI Database 26ai documentation](https://docs.oracle.com/en/database/oracle/oracle-database/26/)
* [Oracle AI Agent Memory Package](https://www.oracle.com/database/ai-agent-memory/)
* [Workshop source repository](https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight)

## Acknowledgements

* **Author** - Ignacio Martinez, Principal Advocate, Oracle AI Developer Experience
* **Last Updated By/Date** - Ignacio Martinez, December 2026
