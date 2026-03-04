 
     
        
        // Canvas and context
        let canvas = document.getElementById('imageCanvas');
        let ctx = canvas.getContext('2d');
        
        // Image storage
        let originalImage = null;
        let currentImage = null;
        let isImageLoaded = false;

        // Filter values (default states)
        let filters = {
            brightness: 100,
            saturation: 100,
            inversion: 0,
            grayscale: 0,
            rotate: 0,
            sepia: 0,
            blur: 0
        };

        // Transform values
        let flipHorizontal = 1;
        let flipVertical = 1;
        let rotationAngle = 0;

        // History for Undo/Redo (array of states)
        let historyStack = [];
        let historyIndex = -1;
        let maxHistory = 50;

        // Roll number configuration
        // Last 2 digits: 29 (ODD)
        // Step size for odd: 3
        let stepSize = 3;
        let rollNumberLastTwo = 29;

        // ============================================
        // INITIALIZATION
        // ============================================

        /**
         * Initialize the application on page load
         * Sets up roll number step size and canvas
         */
        window.onload = function() {
            setupRollNumber();
            setupCanvas();
        };

        /**
         * Setup roll number step size based on last 2 digits
         * Even = step 2, Odd = step 3
         */
        function setupRollNumber() {
            // For roll number 29 (odd), step size is 3
            stepSize = (rollNumberLastTwo % 2 === 0) ? 2 : 3;
            
            // Update all slider steps
            document.getElementById('brightnessSlider').step = stepSize;
            document.getElementById('saturationSlider').step = stepSize;
            document.getElementById('inversionSlider').step = stepSize;
            document.getElementById('grayscaleSlider').step = stepSize;
            document.getElementById('rotateSlider').step = stepSize;
            document.getElementById('sepiaSlider').step = stepSize;
            
            // Update header info
            document.getElementById('rollInfo').textContent = 
                `Roll Number: ${rollNumberLastTwo} (${stepSize === 2 ? 'Even' : 'Odd'}) | Step Size: ${stepSize}`;
            
            showToast(`Step size set to ${stepSize} for ${stepSize === 2 ? 'even' : 'odd'} roll number`);
        }

        /**
         * Setup canvas initial state
         * Hide canvas, show "no image" message
         */
        function setupCanvas() {
            canvas.style.display = 'none';
            document.getElementById('noImageText').style.display = 'block';
        }

        // ============================================
        // IMAGE LOADING
        // ============================================

        /**
         * Load image from file input
         * @param {Event} event - File input change event
         */
        function loadImage(event) {
            const file = event.target.files[0];
            
            if (!file) {
                return;
            }

            const reader = new FileReader();
            
            reader.onload = function(e) {
                const img = new Image();
                
                img.onload = function() {
                    originalImage = img;
                    currentImage = img;
                    isImageLoaded = true;

                    // Reset all filters to default
                    resetAllFilters();

                    // Setup canvas dimensions to fit image
                    setupCanvasDimensions(img);

                    // Draw image on canvas
                    drawImage();

                    // Update UI visibility
                    canvas.style.display = 'block';
                    document.getElementById('noImageText').style.display = 'none';
                    document.getElementById('saveBtn').disabled = false;
                    document.getElementById('resetBtn').disabled = false;

                    // Clear history and add initial state
                    historyStack = [];
                    historyIndex = -1;
                    saveToHistory('Original', 'Initial state');

                    showToast('Image loaded successfully!');
                };

                img.onerror = function() {
                    showToast('Error loading image', true);
                };

                img.src = e.target.result;
            };

            reader.onerror = function() {
                showToast('Error reading file', true);
            };

            reader.readAsDataURL(file);
        }

        /**
         * Setup canvas dimensions to fit image properly
         * Scales down large images to fit within max dimensions
         * @param {HTMLImageElement} img - The loaded image
         */
        function setupCanvasDimensions(img) {
            const maxWidth = 800;
            const maxHeight = 500;
            
            let width = img.width;
            let height = img.height;

            // Scale down if image is too large
            if (width > maxWidth || height > maxHeight) {
                const ratio = Math.min(maxWidth / width, maxHeight / height);
                width = width * ratio;
                height = height * ratio;
            }

            canvas.width = width;
            canvas.height = height;
        }

        // ============================================
        // DRAWING IMAGE WITH FILTERS
        // ============================================

        /**
         * Draw image on canvas with all applied filters and transforms
         * Applies rotation, flip, and CSS filters
         */
        function drawImage() {
            if (!currentImage) return;

            // Clear canvas completely
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Save current context state
            ctx.save();

            // Move to center for rotation transformation
            ctx.translate(canvas.width / 2, canvas.height / 2);

            // Apply rotation (combined rotation angle + rotate slider)
            ctx.rotate(rotationAngle * Math.PI / 180);

            // Apply flip transformations
            ctx.scale(flipHorizontal, flipVertical);

            // Draw image centered at origin
            ctx.drawImage(currentImage, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);

            // Restore context state
            ctx.restore();

            // Apply CSS filters for visual effect on canvas
            applyCSSFilters();
        }

        /**
         * Apply CSS filter string to canvas element
         * Combines all filter values into CSS filter property
         */
        function applyCSSFilters() {
            const filterString = 
                `brightness(${filters.brightness}%) ` +
                `saturate(${filters.saturation}%) ` +
                `invert(${filters.inversion}%) ` +
                `grayscale(${filters.grayscale}%) ` +
                `sepia(${filters.sepia}%) ` +
                `blur(${filters.blur}px)`;

            canvas.style.filter = filterString;
        }

        // ============================================
        // FILTER APPLICATION
        // ============================================

        /**
         * Apply filter and update display
         * Saves state to history after debounce
         * @param {string} filterType - Type of filter to apply
         * @param {number} value - Filter value
         */
        function applyFilter(filterType, value) {
            if (!isImageLoaded) {
                showToast('Please load an image first', true);
                return;
            }

            // Update filter value
            filters[filterType] = parseInt(value);

            // Update display value with appropriate unit
            const valueDisplay = filterType === 'rotate' ? value + '°' : value;
            document.getElementById(filterType + 'Value').textContent = valueDisplay;

            // Redraw image with new filter
            drawImage();

            // Save to history (debounced to avoid too many entries)
            clearTimeout(window.filterTimeout);
            window.filterTimeout = setTimeout(function() {
                saveToHistory(
                    filterType.charAt(0).toUpperCase() + filterType.slice(1), 
                    valueDisplay
                );
            }, 500);
        }

        /**
         * Handle rotate and flip button clicks
         * @param {string} action - Action type: 'left', 'right', 'horizontal', 'vertical'
         */
        function rotateFlip(action) {
            if (!isImageLoaded) {
                showToast('Please load an image first', true);
                return;
            }

            switch(action) {
                case 'left':
                    rotationAngle = (rotationAngle - 90) % 360;
                    
                    document.getElementById('rotateSlider').value = rotationAngle;
                    document.getElementById('rotateValue').textContent = rotationAngle + '°';
                    break;
                case 'right':
                    rotationAngle = (rotationAngle + 90) % 360;
                    
                    document.getElementById('rotateSlider').value = rotationAngle;
                    document.getElementById('rotateValue').textContent = rotationAngle + '°';
                    break;
                case 'horizontal':
                    flipHorizontal = flipHorizontal * -1;
                    break;
                case 'vertical':
                    flipVertical = flipVertical * -1;
                    break;
            }

            // Redraw image with new transform
            drawImage();
            
            // Save to history
            saveToHistory('Transform', action);
        }

        // ============================================
        // RESET FUNCTIONALITY
        // ============================================

        /**
         * Reset all filters to default values
         * Restores image to original state
         */
        function resetFilters() {
            if (!isImageLoaded) {
                showToast('Please load an image first', true);
                return;
            }

            // Reset all filter values to defaults
            resetAllFilters();

            // Redraw image without filters
            drawImage();

            // Save reset action to history
            saveToHistory('Reset', 'All filters reset');

            showToast('All filters reset!');
        }

        /**
         * Reset all filter values to their defaults
         * Updates all sliders and displays
         */
        function resetAllFilters() {
            // Reset filter object
            filters = {
                brightness: 100,
                saturation: 100,
                inversion: 0,
                grayscale: 0,
                rotate: 0,
                sepia: 0,
                blur: 0
            };

            // Reset transform values
            flipHorizontal = 1;
            flipVertical = 1;
            rotationAngle = 0;

            // Reset all slider values
            document.getElementById('brightnessSlider').value = 100;
            document.getElementById('saturationSlider').value = 100;
            document.getElementById('inversionSlider').value = 0;
            document.getElementById('grayscaleSlider').value = 0;
            document.getElementById('rotateSlider').value = 0;
            document.getElementById('sepiaSlider').value = 0;
            document.getElementById('blurSlider').value = 0;

            // Reset all value displays
            document.getElementById('brightnessValue').textContent = '100';
            document.getElementById('saturationValue').textContent = '100';
            document.getElementById('inversionValue').textContent = '0';
            document.getElementById('grayscaleValue').textContent = '0';
            document.getElementById('rotateValue').textContent = '0°';
            document.getElementById('sepiaValue').textContent = '0';
            document.getElementById('blurValue').textContent = '0';
        }

        // ============================================
        // SAVE IMAGE
        // ============================================

        /**
         * Save edited image to disk as PNG
         * Creates temporary canvas to apply filters permanently
         */
        function saveImage() {
            if (!isImageLoaded) {
                showToast('Please load an image first', true);
                return;
            }

            // Create temporary canvas for saving
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = canvas.width;
            tempCanvas.height = canvas.height;
            const tempCtx = tempCanvas.getContext('2d');

            // Apply filters to temp context
            tempCtx.filter = canvas.style.filter;
            
            // Save context state
            tempCtx.save();

            // Move to center for rotation
            tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);

            // Apply rotation
            tempCtx.rotate((rotationAngle + filters.rotate) * Math.PI / 180);

            // Apply flip
            tempCtx.scale(flipHorizontal, flipVertical);

            // Draw image
            tempCtx.drawImage(
                currentImage, 
                -tempCanvas.width / 2, 
                -tempCanvas.height / 2, 
                tempCanvas.width, 
                tempCanvas.height
            );

            // Restore context
            tempCtx.restore();

            // Create download link
            const link = document.createElement('a');
            link.download = 'edited-image-' + Date.now() + '.png';
            link.href = tempCanvas.toDataURL('image/png');
            link.click();

            showToast('Image saved successfully!');
        }

        // ============================================
        // UNDO/REDO FUNCTIONALITY
        // ============================================

        /**
         * Save current state to history stack
         * @param {string} filterName - Name of filter/action
         * @param {string} filterValue - Value of filter/action
         */
        function saveToHistory(filterName, filterValue) {
            // Remove any future states if we're not at the end
            if (historyIndex < historyStack.length - 1) {
                historyStack = historyStack.slice(0, historyIndex + 1);
            }

            // Create history entry with all current state
            const entry = {
                filters: {...filters},
                flipHorizontal: flipHorizontal,
                flipVertical: flipVertical,
                rotationAngle: rotationAngle,
                filterName: filterName,
                filterValue: filterValue,
                timestamp: new Date().toLocaleTimeString()
            };

            // Add to history stack
            historyStack.push(entry);
            historyIndex = historyStack.length - 1;

            // Limit history size to prevent memory issues
            if (historyStack.length > maxHistory) {
                historyStack.shift();
                historyIndex--;
            }

            // Update history panel display
            updateHistoryPanel();

            // Update undo/redo button states
            updateUndoRedoButtons();
        }

        /**
         * Undo last action - revert to previous state
         */
        function undo() {
            if (historyIndex > 0) {
                historyIndex--;
                restoreState(historyStack[historyIndex]);
                updateHistoryPanel();
                updateUndoRedoButtons();
                showToast('Undo successful');
            }
        }

        /**
         * Redo last undone action - restore next state
         */
        function redo() {
            if (historyIndex < historyStack.length - 1) {
                historyIndex++;
                restoreState(historyStack[historyIndex]);
                updateHistoryPanel();
                updateUndoRedoButtons();
                showToast('Redo successful');
            }
        }

        /**
         * Restore state from history entry
         * @param {Object} entry - History entry to restore
         */
        function restoreState(entry) {
            // Restore filter values
            filters = {...entry.filters};
            flipHorizontal = entry.flipHorizontal;
            flipVertical = entry.flipVertical;
            rotationAngle = entry.rotationAngle;

            // Update all slider values
            document.getElementById('brightnessSlider').value = filters.brightness;
            document.getElementById('saturationSlider').value = filters.saturation;
            document.getElementById('inversionSlider').value = filters.inversion;
            document.getElementById('grayscaleSlider').value = filters.grayscale;
            document.getElementById('rotateSlider').value = filters.rotate;
            document.getElementById('sepiaSlider').value = filters.sepia;
            document.getElementById('blurSlider').value = filters.blur;

            // Update all value displays
            document.getElementById('brightnessValue').textContent = filters.brightness;
            document.getElementById('saturationValue').textContent = filters.saturation;
            document.getElementById('inversionValue').textContent = filters.inversion;
            document.getElementById('grayscaleValue').textContent = filters.grayscale;
            document.getElementById('rotateValue').textContent = filters.rotate + '°';
            document.getElementById('sepiaValue').textContent = filters.sepia;
            document.getElementById('blurValue').textContent = filters.blur;

            // Redraw image with restored state
            drawImage();
        }

        /**
         * Update undo/redo button enabled/disabled states
         */
        function updateUndoRedoButtons() {
            document.getElementById('undoBtn').disabled = historyIndex <= 0;
            document.getElementById('redoBtn').disabled = historyIndex >= historyStack.length - 1;
        }

        // ============================================
        // HISTORY PANEL
        // ============================================

        /**
         * Update history panel display
         * Shows all applied filters in reverse order (newest first)
         */
        function updateHistoryPanel() {
            const historyList = document.getElementById('historyList');
            historyList.innerHTML = '';

            if (historyStack.length === 0) {
                historyList.innerHTML = '<li class="empty-history">No history yet</li>';
                return;
            }

            // Display history in reverse order (newest first)
            for (let i = historyStack.length - 1; i >= 0; i--) {
                const entry = historyStack[i];
                const li = document.createElement('li');
                li.className = 'history-item';
                
                // Mark current state as active
                if (i === historyIndex) {
                    li.classList.add('active');
                }

                li.innerHTML = `
                    <div class="history-item-left">
                        <span class="history-item-number">#${i + 1}</span>
                        <span class="history-item-name">${entry.filterName}</span>
                    </div>
                    <span class="history-item-value">${entry.filterValue}</span>
                `;

                // Click to restore to this state
                li.onclick = function() {
                    if (i !== historyIndex) {
                        historyIndex = i;
                        restoreState(entry);
                        updateHistoryPanel();
                        updateUndoRedoButtons();
                        showToast('Restored to state #' + (i + 1));
                    }
                };

                historyList.appendChild(li);
            }
        }

        // ============================================
        // TOAST NOTIFICATIONS
        // ============================================

        /**
         * Show toast notification
         * @param {string} message - Message to display
         * @param {boolean} isError - Whether this is an error message
         */
        function showToast(message, isError = false) {
            const toast = document.getElementById('toast');
            toast.textContent = message;
            toast.className = 'toast' + (isError ? ' error' : '');
            toast.classList.add('show');

            setTimeout(function() {
                toast.classList.remove('show');
            }, 3000);
        }

        // ============================================
        // KEYBOARD SHORTCUTS
        // ============================================

        /**
         * Keyboard shortcuts:
         * Ctrl+Z = Undo
         * Ctrl+Y or Ctrl+Shift+Z = Redo
         * Ctrl+S = Save Image
         */
        document.addEventListener('keydown', function(event) {
            // Ctrl+Z for Undo
            if (event.ctrlKey && event.key === 'z') {
                event.preventDefault();
                undo();
            }

            // Ctrl+Y or Ctrl+Shift+Z for Redo
            if (event.ctrlKey && (event.key === 'y' || (event.shiftKey && event.key === 'z'))) {
                event.preventDefault();
                redo();
            }

            // Ctrl+S for Save
            if (event.ctrlKey && event.key === 's') {
                event.preventDefault();
                saveImage();
            }
        });

        // ============================================
        // RESPONSIVE HANDLING
        // ============================================

        /**
         * Handle window resize
         * Recalculates canvas dimensions for responsive display
         */
        window.addEventListener('resize', function() {
            if (isImageLoaded && originalImage) {
                setupCanvasDimensions(originalImage);
                drawImage();
            }
        });

        // ============================================
        // END OF APPLICATION
        // ============================================
    