# --- Injected by Resource Manager --------------------------------------------
variable "tenancy_ocid" { default = "" }
variable "region" { default = "" }
variable "compartment_ocid" { default = "" }

# --- Injected by LiveLabs sandbox provisioning (same names as the LiveLabs
# --- ll-orm-mkplc-freetier template) ------------------------------------------
variable "ociTenancyOcid" { default = "" }
variable "ociCompartmentOcid" { default = "" }
variable "ociRegionIdentifier" { default = "" }
variable "ociPublicSubnetOcid" { default = "" }
variable "resUserPublicKey" { default = "" }

# --- Instance ---------------------------------------------------------------
variable "availability_domain_name" {
  description = "Empty = first availability domain of the region."
  default     = ""
}

variable "instance_shape" {
  default = "VM.Standard.E5.Flex"
}

variable "instance_ocpus" {
  description = "4 OCPUs = 8 vCPUs: database, agent backend, UI, JupyterLab and the GNOME desktop with Chrome."
  default     = 4
}

variable "instance_memory_gbs" {
  default = 32
}

variable "boot_volume_size_gbs" {
  description = "The database container image alone is ~10 GB; 100 GB leaves room for data and Docker layers."
  default     = 100
}

variable "ssh_public_key" {
  description = "Optional. The noVNC desktop needs no SSH key."
  default     = ""
}

# --- Image ------------------------------------------------------------------
variable "instance_image_id" {
  description = "LiveLabs custom image OCID. Empty = build from source on the latest Oracle Linux 8 image."
  default     = ""
}

variable "use_marketplace_image" {
  description = "true once the image is published as a private Oracle Marketplace listing."
  default     = false
}

variable "mp_listing_id" { default = "" }
variable "mp_listing_resource_version" { default = "" }

variable "source_repo_url" {
  description = "Repository cloned by cloud-init when building from source."
  default     = "https://github.com/jasperan-org/financial-data-agent-harness-workshop-lightweight.git"
}

variable "source_repo_ref" {
  default = "main"
}

# --- Network ----------------------------------------------------------------
variable "existing_subnet_id" {
  description = "Optional public subnet. Empty = create a VCN with SSH (22) and noVNC (80, 6080) ingress."
  default     = ""
}

# --- noVNC desktop (LiveLabs metadata contract) -----------------------------
variable "novnc_delay_sec" {
  description = "Wait before showing the desktop URL so services finish starting (custom image mode)."
  default     = "300s"
}

variable "desktop_guide_url" {
  default = "https://oracle-livelabs.github.io/analytics-ai/financial-data-agent-26ai/workshops/desktop/"
}

variable "desktop_app1_url" {
  default = "http://localhost:8888/lab/tree/notebook_student.ipynb"
}

variable "desktop_app2_url" {
  default = "http://localhost:3000"
}

# --- LLM (optional; written to app/.env by fda-firstboot) -------------------
variable "oci_genai_api_key" {
  description = "OCI Generative AI API key. Empty = learners run fda-set-llm-key on the desktop."
  default     = ""
  sensitive   = true
}

variable "oci_genai_endpoint" {
  default = "https://inference.generativeai.us-phoenix-1.oci.oraclecloud.com"
}

variable "llm_model" {
  default = "xai.grok-4.3"
}

variable "tavily_api_key" {
  description = "Optional Tavily key for the agent's web search tool."
  default     = ""
  sensitive   = true
}
