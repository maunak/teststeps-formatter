// HTML Formatter Tool - JavaScript
function updateDebugInfo(message) {
    const debugContent = document.getElementById('debugContent');
    if (debugContent) {
        const timestamp = new Date().toLocaleTimeString();
        debugContent.innerHTML += `<div>[${timestamp}] ${message}</div>`;
        debugContent.scrollTop = debugContent.scrollHeight;
    }
}

class HTMLFormatter {
    constructor() {
        this.currentOutput = '';
        this.currentFileName = '';
    }



    showStatus(message, isError = false) {
        const statusEl = document.getElementById('statusMessage');
        statusEl.textContent = message;
        statusEl.className = `status-message ${isError ? 'status-error' : 'status-success'}`;
        statusEl.style.display = 'block';
        
        setTimeout(() => {
            statusEl.style.display = 'none';
        }, 3000);
    }

    decodeHtmlEntities(text) {
        // Replace unicode escapes ONLY, keep HTML entities intact
        text = text.replace(/\\u003C/g, '<');
        text = text.replace(/\\u003E/g, '>');
        text = text.replace(/\\"/g, '"');
        
        // Do NOT decode HTML entities like &lt; &gt; - keep them as-is
        return text;
    }

    formatStepsXml(content) {
        // Simple and direct formatting based on your perfect example
        const lines = [];
        content = content.trim();
        
        // Extract steps attributes and content
        const stepsMatch = content.match(/<steps([^>]*?)>(.*?)<\/steps>/s);
        if (!stepsMatch) {
            return content;
        }

        const [, stepsAttrs, stepsContent] = stepsMatch;
        lines.push(`<steps${stepsAttrs}>`);
        
        // Find all steps
        const stepMatches = [...stepsContent.matchAll(/<step([^>]*?)>(.*?)<\/step>/gs)];
        
        for (const stepMatch of stepMatches) {
            const [, stepAttrs, stepContent] = stepMatch;
            lines.push(`\t<step${stepAttrs}>`);
            
            // Find all parameterizedString elements
            const paramMatches = [...stepContent.matchAll(/<parameterizedString([^>]*?)>(.*?)<\/parameterizedString>/gs)];
            
            for (const paramMatch of paramMatches) {
                const [, paramAttrs, paramContent] = paramMatch;
                lines.push(`\t\t<parameterizedString${paramAttrs}>`);
                lines.push(`\t\t\t${paramContent.trim()}</parameterizedString>`);
            }
            
            // Always add description
            lines.push(`\t\t<description />`);
            lines.push(`\t</step>`);
        }
        
        lines.push('</steps>');
        return lines.join('\n');
    }

    formatGenericXml(content) {
        // Simple XML formatting for non-steps content
        let formatted = content;
        let indentLevel = 0;
        const lines = [];
        
        // Split by tags while preserving them
        const parts = formatted.split(/(<[^>]+>)/);
        
        for (const part of parts) {
            if (!part.trim()) continue;
            
            if (part.startsWith('</')) {
                // Closing tag
                indentLevel = Math.max(0, indentLevel - 1);
                lines.push('\t'.repeat(indentLevel) + part);
            } else if (part.startsWith('<') && !part.endsWith('/>')) {
                // Opening tag
                lines.push('\t'.repeat(indentLevel) + part);
                if (!part.startsWith('<?') && !part.startsWith('<!')) {
                    indentLevel++;
                }
            } else if (part.startsWith('<') && part.endsWith('/>')) {
                // Self-closing tag
                lines.push('\t'.repeat(indentLevel) + part);
            } else {
                // Text content
                if (part.trim()) {
                    lines.push('\t'.repeat(indentLevel) + part.trim());
                }
            }
        }
        
        return lines.join('\n');
    }

    formatContent(content) {
        updateDebugInfo(`Input content length: ${content.length}`);
        
        if (!content || content.trim().length === 0) {
            updateDebugInfo('Error: No content to format');
            return 'No content to format. Please provide valid HTML content.';
        }
        
        // Decode HTML entities and unicode escapes
        const decodedContent = this.decodeHtmlEntities(content);
        updateDebugInfo(`Decoded content length: ${decodedContent.length}`);
        
        // Simple check and format
        if (decodedContent.includes('<steps') && decodedContent.includes('</steps>')) {
            updateDebugInfo('Formatting as steps XML');
            return this.formatStepsXml(decodedContent);
        } else {
            updateDebugInfo('No steps found, returning decoded content');
            return decodedContent;
        }
    }

    displayOutput(formattedContent, fileName = '') {
        const outputArea = document.getElementById('outputArea');
        const copyBtn = document.getElementById('copyBtn');
        
        outputArea.textContent = formattedContent;
        this.currentOutput = formattedContent;
        this.currentFileName = fileName;
        
        copyBtn.style.display = formattedContent ? 'inline-block' : 'none';
    }

    addToFileList(fileName, originalSize, formattedSize) {
        const fileList = document.getElementById('fileList');
        
        // Clear "no files" message
        if (this.processedFiles.length === 0) {
            fileList.innerHTML = '';
        }
        
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <div>
                <div class="file-name">${fileName}</div>
                <div class="file-size">Original: ${this.formatFileSize(originalSize)} → Formatted: ${this.formatFileSize(formattedSize)}</div>
            </div>
            <button class="download-btn" onclick="formatter.downloadFile('${fileName}')">
                Download
            </button>
        `;
        
        fileItem.addEventListener('click', (e) => {
            if (!e.target.classList.contains('download-btn')) {
                const fileData = this.processedFiles.find(f => f.name === fileName);
                if (fileData) {
                    this.displayOutput(fileData.formatted, fileName);
                }
            }
        });
        
        fileList.appendChild(fileItem);
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    async processFiles(files) {
        if (files.length === 0) {
            this.showStatus('No valid HTML files selected', true);
            return;
        }

        for (const file of files) {
            try {
                const content = await this.readFile(file);
                console.log(`Processing file: ${file.name}`, content);
                
                if (!content || content.trim().length === 0) {
                    this.showStatus(`File ${file.name} is empty or could not be read`, true);
                    continue;
                }
                
                const formattedContent = this.formatContent(content);
                
                const fileData = {
                    name: file.name,
                    original: content,
                    formatted: formattedContent,
                    originalSize: content.length,
                    formattedSize: formattedContent.length
                };
                
                this.processedFiles.push(fileData);
                this.addToFileList(file.name, fileData.originalSize, fileData.formattedSize);
                
                // Display the first file's output
                if (files.length === 1) {
                    this.displayOutput(formattedContent, file.name);
                }
                
            } catch (error) {
                console.error(`Error processing ${file.name}:`, error);
                this.showStatus(`Error processing ${file.name}: ${error.message}`, true);
            }
        }
        
        this.showStatus(`Successfully processed ${files.length} file(s)`);
        
        // Clear file input
        document.getElementById('fileInput').value = '';
    }

    readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.onerror = e => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
    }

    downloadOutput() {
        if (!this.currentOutput) {
            this.showStatus('No content to download', true);
            return;
        }
        
        const fileName = this.currentFileName 
            ? `formatted_${this.currentFileName}`
            : 'formatted_content.html';
            
        this.downloadFile(fileName);
    }

    downloadFile(fileName) {
        const fileData = this.processedFiles.find(f => f.name === fileName);
        if (!fileData) {
            this.showStatus('File not found', true);
            return;
        }
        
        const blob = new Blob([fileData.formatted], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `formatted_${fileName}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showStatus(`Downloaded: formatted_${fileName}`);
    }
}

// Global functions
function formatFromText() {
    const textInput = document.getElementById('textInput');
    const content = textInput.value.trim();
    
    if (!content) {
        formatter.showStatus('Please enter some content to format', true);
        return;
    }
    
    try {
        const formattedContent = formatter.formatContent(content);
        formatter.displayOutput(formattedContent, 'pasted_content.html');
        formatter.showStatus('Content formatted successfully');
    } catch (error) {
        formatter.showStatus(`Error formatting content: ${error.message}`, true);
    }
}

function clearAll() {
    document.getElementById('textInput').value = '';
    formatter.displayOutput('');
    formatter.currentFileName = '';
    formatter.currentOutput = '';
    
    formatter.showStatus('All content cleared');
}

function copyContent() {
    if (!formatter.currentOutput) {
        formatter.showStatus('No content to copy', true);
        return;
    }
    
    navigator.clipboard.writeText(formatter.currentOutput).then(() => {
        formatter.showStatus('Content copied to clipboard! ✅');
    }).catch(err => {
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = formatter.currentOutput;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        formatter.showStatus('Content copied to clipboard! ✅');
    });
}

// Initialize the formatter
const formatter = new HTMLFormatter();